import { Injectable } from '@nestjs/common';
import readWorkbook, { type CellValue } from 'read-excel-file/node';
import { parser } from 'sax';
import { StringDecoder } from 'node:string_decoder';
import { fromBufferPromise } from 'yauzl';
import { MAX_MEMBER_IMPORT_FILE_BYTES, type IMemberImportSpreadsheetPort } from '../application/ports/member-import-spreadsheet.port';
import { MemberImportError } from '../domain/exceptions/member-import.error';

const MAX_ROWS = 1000;
const MAX_WORKSHEET_COLUMNS = 26;
const MAX_EXPANDED_BYTES = 4 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 128;
const HEADER = ['nome', 'e-mail', 'telefone'];

function cellText(value: CellValue<string> | null): string | null {
  if (value == null) return null;
  const text = value instanceof Date ? value.toISOString() : String(value).trim();
  if (text.length > 512 || text.includes('\0')) throw new MemberImportError();
  return text || null;
}

function checkCellReference(address: string): void {
  const match = /^[A-Z]([1-9]\d{0,3})$/.exec(address);
  if (!match || Number(match[1]) > MAX_ROWS + 1) throw new MemberImportError();
}

function workbookXmlParser() {
  const xml = parser(true);
  let rows = 0;
  let columns = 0;
  xml.ondoctype = () => { throw new MemberImportError(); };
  xml.onerror = () => { throw new MemberImportError(); };
  xml.onopentag = ({ name, attributes }) => {
    const tag = name.split(':').at(-1);
    const attrs = attributes as Record<string, string>;
    if (tag === 'row') {
      columns = 0;
      if (++rows > MAX_ROWS + 1 || (attrs.r && (!/^[1-9]\d{0,3}$/.test(attrs.r) || Number(attrs.r) > MAX_ROWS + 1))) {
        throw new MemberImportError();
      }
    }
    if (tag === 'c') {
      if (++columns > MAX_WORKSHEET_COLUMNS) throw new MemberImportError();
      if (attrs.r) checkCellReference(attrs.r);
    }
    if (tag === 'dimension' && attrs.ref) {
      for (const address of attrs.ref.split(':')) checkCellReference(address);
    }
  };
  return xml;
}

async function checkArchive(file: Buffer): Promise<void> {
  if (file.length > MAX_MEMBER_IMPORT_FILE_BYTES) throw new MemberImportError();
  const zip = await fromBufferPromise(file, { lazyEntries: true, strictFileNames: true, validateEntrySizes: true });
  try {
    if (zip.entryCount > MAX_ARCHIVE_ENTRIES) throw new MemberImportError();
    const names = new Set<string>();
    let expanded = 0;
    for await (const entry of zip.eachEntry()) {
      if (names.has(entry.fileName)) throw new MemberImportError();
      names.add(entry.fileName);
      expanded += entry.uncompressedSize;
      if (expanded > MAX_EXPANDED_BYTES) throw new MemberImportError();
      const stream = await zip.openReadStreamPromise(entry);
      const xml = entry.fileName.endsWith('.xml') ? workbookXmlParser() : null;
      const decoder = new StringDecoder('utf8');
      for await (const chunk of stream) {
        if (xml) xml.write(decoder.write(chunk));
      }
      if (xml) xml.write(decoder.end()).close();
    }
  } finally {
    zip.close();
  }
}

@Injectable()
export class XlsxMemberImportSpreadsheet implements IMemberImportSpreadsheetPort {
  async read(file: Buffer) {
    try {
      await checkArchive(file);
      const [sheet, extraSheet] = await readWorkbook(file, { parseNumber: value => value });
      if (!sheet || extraSheet) throw new MemberImportError();
      const [header, ...data] = sheet.data;
      if (!header || header.slice(3).some(value => cellText(value)) ||
          !HEADER.every((name, index) => cellText(header[index] ?? null)?.toLowerCase() === name)) {
        throw new MemberImportError();
      }
      if (data.length > MAX_ROWS) throw new MemberImportError();
      const rows = data.flatMap((row, index) => {
        if (row.slice(3).some(value => cellText(value))) throw new MemberImportError();
        const [name, email, phone] = [0, 1, 2].map(column => cellText(row[column] ?? null));
        return name || email || phone ? [{ rowNumber: index + 2, name, email, phone }] : [];
      });
      if (!rows.length) throw new MemberImportError();
      return rows;
    } catch {
      throw new MemberImportError();
    }
  }
}
