type LogLevel = "info" | "error";
type LogContext = Readonly<Record<string, string | number | boolean>>;

/**
 * Writes client diagnostics to stderr when debugging is enabled.
 */
export class ClientLogger {
  /**
   * Creates a logger scoped to one client.
   *
   * @param client - Name of the client producing log entries.
   * @param enabled - Whether diagnostics should be emitted.
   */
  public constructor(
    private readonly client: string,
    private readonly enabled: boolean
  ) {}

  /**
   * Writes a debug-level event when diagnostics are enabled.
   *
   * @param event - Description of the event.
   * @param context - Optional structured event details.
   */
  public debug(event: string, context: LogContext = {}): void {
    this.write("debug", event, context);
  }

  /**
   * Writes an informational or error event when diagnostics are enabled.
   *
   * @param level - Log level for the event.
   * @param event - Description of the event.
   * @param context - Optional structured event details.
   */
  public log(level: LogLevel, event: string, context: LogContext = {}): void {
    this.write(level, event, context);
  }

  /**
   * Serializes an event and routes errors through `console.error`.
   *
   * @param level - Log level for the event.
   * @param event - Description of the event.
   * @param context - Structured event details.
   */
  private write(
    level: "debug" | LogLevel,
    event: string,
    context: LogContext
  ): void {
    if (!this.enabled) {
      return;
    }

    const entry = JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      client: this.client,
      event,
      ...context,
    });

    if (level === "error") {
      console.error(entry);

      return;
    }

    process.stderr.write(`${entry}\n`);
  }
}
