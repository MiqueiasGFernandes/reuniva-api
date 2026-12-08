export type ProblemErrorDetails = {
  type: string;
  title: string;
  status: number;
  detail: string;
  extensions?: Record<string, unknown>;
};

export class ProblemError extends Error {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly extensions: Record<string, unknown>;

  constructor({ type, title, status, detail, extensions = {} }: ProblemErrorDetails) {
    super(detail);
    this.type = type;
    this.title = title;
    this.status = status;
    this.extensions = extensions;
  }
}
