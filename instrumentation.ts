import { logger } from "@/lib/logger"
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    logger.log(`[server] Next.js запущен HOST=${process.env.HOST} PORT=${process.env.PORT}`)
    const { startTokenRefreshLoop } = await import("./lib/cdek-token")
    startTokenRefreshLoop()
  }
}
