type LogMethod = (...data: unknown[]) => void

function timestamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date)

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""

  return `${value("month")} ${value("day")}, ${value("hour")}:${value("minute")}`
}

function write(method: "log" | "info" | "warn" | "error" | "debug", data: unknown[]) {
  console[method](`[${timestamp()}]`, ...data)
}

export const logger: Record<"log" | "info" | "warn" | "error" | "debug", LogMethod> = {
  log: (...data) => write("log", data),
  info: (...data) => write("info", data),
  warn: (...data) => write("warn", data),
  error: (...data) => write("error", data),
  debug: (...data) => write("debug", data),
}
