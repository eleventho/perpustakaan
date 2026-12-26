export {};

declare global {
  interface BilikNDEFRecord {
    recordType: string;
    mediaType?: string;
    data?: DataView;
  }

  interface BilikNDEFMessage {
    records: readonly BilikNDEFRecord[];
  }

  interface BilikNDEFReadingEvent extends Event {
    message: BilikNDEFMessage;
    serialNumber: string;
  }

  interface BilikNDEFReader {
    onreading: ((event: BilikNDEFReadingEvent) => void) | null;
    onreadingerror: ((event: Event) => void) | null;
    scan(options?: { signal?: AbortSignal }): Promise<void>;
    write(
      message: {
        records: Array<{
          recordType: "mime";
          mediaType: string;
          data: string;
        }>;
      },
      options?: { signal?: AbortSignal; overwrite?: boolean }
    ): Promise<void>;
  }

  interface Window {
    NDEFReader?: new () => BilikNDEFReader;
  }
}
