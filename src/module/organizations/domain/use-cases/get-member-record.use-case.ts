import type { MemberSearchItem } from '../repositories/member-record.repository';

export interface GetMemberRecordCommand {
  organizationId: string;
  memberId: string;
  authorization?: string;
}

export interface IGetMemberRecordUseCase {
  execute(command: GetMemberRecordCommand): Promise<MemberSearchItem>;
}
