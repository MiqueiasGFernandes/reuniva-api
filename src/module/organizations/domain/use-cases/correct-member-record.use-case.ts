import type { MemberRecordCorrection } from '../repositories/member-record.repository';

export interface CorrectMemberRecordCommand {
  organizationId: string;
  memberId: string;
  authorization?: string;
  changes: MemberRecordCorrection;
}

export interface ICorrectMemberRecordUseCase {
  execute(command: CorrectMemberRecordCommand): Promise<void>;
}
