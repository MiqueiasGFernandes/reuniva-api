import { logLevelsFor, requestContext } from '../../src/observability';
import { Logger } from '@nestjs/common';
import { applicationLoggerProvider } from '../../src/infrastructure/providers/logger.provider';

describe('observability', () => {
  it('selects Nest levels by minimum severity and rejects invalid configuration', () => {
    expect(logLevelsFor('warn')).toEqual(['fatal', 'error', 'warn']);
    expect(logLevelsFor('debug')).toEqual(['fatal', 'error', 'warn', 'log', 'debug']);
    expect(() => logLevelsFor('invalid')).toThrow('LOG_LEVEL');
  });

  it('keeps request identifiers isolated across concurrent asynchronous work', async () => {
    const ids = await Promise.all(['first', 'second'].map(id => requestContext.run(id, async () => {
      await Promise.resolve();
      return requestContext.getStore();
    })));
    expect(ids).toEqual(['first', 'second']);
    expect(requestContext.getStore()).toBeUndefined();
  });

  it('filters actual Nest logger output at the configured threshold', () => {
    const stdout = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const stderr = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      Logger.overrideLogger(logLevelsFor('warn'));
      const logger = new Logger('ObservabilityTest');
      logger.error('erro visível');
      logger.warn('aviso visível');
      logger.log('informação oculta');
      logger.debug('depuração oculta');
      const output = [...stdout.mock.calls, ...stderr.mock.calls].map(call => String(call[0])).join('');
      expect(output).toContain('erro visível');
      expect(output).toContain('aviso visível');
      expect(output).not.toContain('informação oculta');
      expect(output).not.toContain('depuração oculta');
    } finally {
      Logger.overrideLogger(logLevelsFor('log'));
      stdout.mockRestore();
      stderr.mockRestore();
    }
  });

  it.each([
    ['log', 'log'],
    ['debug', 'debug'],
    ['verbose', 'verbose'],
    ['warn', 'warn'],
    ['error', 'error'],
    ['fatal', 'fatal'],
  ] as const)(
    'forwards the %s level and request context to Nest', (level, nestLevel) => {
      const sink = jest.spyOn(Logger.prototype, nestLevel).mockImplementation(() => {});
      const entry = { context: 'ObservabilityTest', event: 'synthetic_event', message: 'Mensagem sintética.' };
      try {
        requestContext.run('synthetic-request', () => applicationLoggerProvider.useValue[level](entry));
        expect(sink).toHaveBeenCalledWith({ ...entry, requestId: 'synthetic-request' }, 'ObservabilityTest');
      } finally {
        sink.mockRestore();
      }
    },
  );
  it('prints the use case context through the shared adapter', () => {
    const output = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    try {
      Logger.overrideLogger(logLevelsFor('log'));
      applicationLoggerProvider.useValue.log({ context: 'CreateAccountUseCase', event: 'synthetic_event', message: 'Evento sintético.' });
      const text = output.mock.calls.map(call => String(call[0])).join('');
      expect(text).toContain('[CreateAccountUseCase]');
      expect(text).not.toContain('[Application]');
    } finally {
      Logger.overrideLogger(logLevelsFor('log'));
      output.mockRestore();
    }
  });

});
