/**
 * Turso client for Deno.
 * Uses the Turso HTTP pipeline API, so no native module is needed.
 */

export type ArgValue = string | number | null;
export type TursoRow = Record<string, unknown>;
export type TursoResult = { columns: string[]; rows: TursoRow[] };

function encodeArg(value: ArgValue) {
  if (value === null) return { type: "null" };
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? { type: "integer", value: String(value) }
      : { type: "real", value: String(value) };
  }
  return { type: "text", value };
}

function decodeValue(cell: { type?: string; value?: unknown } | null | undefined): unknown {
  if (!cell) return null;
  switch (cell.type) {
    case "text":
      return String(cell.value ?? "");
    case "integer":
    case "real":
      return Number(cell.value);
    case "null":
      return null;
    default:
      return cell.value ?? null;
  }
}

export function pipelineUrl(url: string): string {
  const withScheme = /^[a-z]+:\/\//i.test(url) ? url : `https://${url}`;
  const parsed = new URL(withScheme.replace(/^libsql:\/\//i, "https://"));
  if (!parsed.pathname || parsed.pathname === "/") {
    parsed.pathname = "/v2/pipeline";
  } else if (!parsed.pathname.endsWith("/v2/pipeline")) {
    parsed.pathname = `${parsed.pathname.replace(/\/$/, "")}/v2/pipeline`;
  }
  return parsed.toString();
}

export class TursoClient {
  #endpoint: string;
  #token: string;

  constructor(url: string, token: string) {
    this.#endpoint = pipelineUrl(url);
    this.#token = token;
  }

  async execute(sql: string, args: ArgValue[] = []): Promise<TursoResult> {
    const response = await fetch(this.#endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.#token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: [
          { type: "execute", stmt: { sql, args: args.map(encodeArg) } },
          { type: "close" },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Turso error ${response.status}: ${detail.slice(0, 200)}`);
    }

    const body = (await response.json()) as {
      results?: Array<{ type: string; error?: { message?: string }; response?: { result?: { cols?: Array<{ name: string }>; rows?: Array<Array<{ type?: string; value?: unknown }>> } } }>;
    };
    const first = body.results?.[0];
    if (!first) throw new Error("Turso returned no result.");
    if (first.type === "error") {
      throw new Error(first.error?.message ?? "Turso query failed.");
    }

    const result = first.response?.result;
    const columns = (result?.cols ?? []).map((column) => column.name);
    const rows = (result?.rows ?? []).map((row) =>
      Object.fromEntries(columns.map((name, index) => [name, decodeValue(row[index])]))
    );
    return { columns, rows };
  }
}
