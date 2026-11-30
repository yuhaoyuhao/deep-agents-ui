import type { Message } from "@langchain/langgraph-sdk";

const CLIENT_HEADER = "X-Deep-Agents-UI";
const CLIENT_HEADER_VALUE = "deep-agents-ui";
const MAX_SUBJECT_LENGTH = 70;

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";

  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part) {
        const text = (part as { text?: unknown }).text;
        return typeof text === "string" ? text : "";
      }
      return "";
    })
    .join("");
}

/**
 * The final assistant reply is the report the user wants delivered.
 */
export function findLatestReport(
  messages: Message[]
): { id: string; text: string } | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.type !== "ai") continue;

    const text = contentToText(message.content).trim();
    if (text) {
      return { id: message.id ?? `message-${index}`, text };
    }
  }
  return null;
}

export function toSubject(report: string): string {
  const firstLine = report
    .split("\n")
    .map((line) => line.replace(/^#+\s*/, "").trim())
    .find((line) => line.length > 0);

  return (firstLine ?? "Deep Agent report").slice(0, MAX_SUBJECT_LENGTH);
}

export async function sendReportEmail(
  deploymentUrl: string,
  subject: string,
  body: string
): Promise<string> {
  const response = await fetch(
    `${deploymentUrl.replace(/\/+$/, "")}/email/send`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [CLIENT_HEADER]: CLIENT_HEADER_VALUE,
      },
      body: JSON.stringify({ subject, body }),
    }
  );

  const payload = (await response.json().catch(() => null)) as {
    ok?: boolean;
    detail?: string;
  } | null;

  if (!response.ok || !payload?.ok) {
    throw new Error(
      payload?.detail ?? `Email request failed with HTTP ${response.status}`
    );
  }

  return payload.detail ?? "Email sent";
}
