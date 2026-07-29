/**
 * Генерация SVG-превью первой страницы каждого PDF.
 *
 * Как это работает:
 *   Для каждого файла public/pdf/<name>.pdf берётся ТОЛЬКО первая страница
 *   и конвертируется в настоящий вектор public/pdf/previews/<name>.svg
 *   с помощью pdftocairo (входит в poppler-utils).
 *
 * Требования:
 *   Должен быть установлен pdftocairo:
 *     - macOS:        brew install poppler
 *     - Ubuntu/Debian: sudo apt-get install -y poppler-utils
 *     - Fedora/Amazon: sudo dnf install -y poppler-utils
 *   Проверка: pdftocairo -v
 *
 * Запуск:
 *   node scripts/pdf-previews.mjs
 *   npm run pdf:previews
 */

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { readdir, mkdir, stat } from "node:fs/promises"
import path from "node:path"
import process from "node:process"

const execFileAsync = promisify(execFile)

const PDF_DIR = path.resolve("public/pdf")
const OUT_DIR = path.join(PDF_DIR, "previews")

async function ensurePdftocairo() {
  try {
    await execFileAsync("pdftocairo", ["-v"])
  } catch {
    console.error(
      "\n[pdf-previews] Не найден pdftocairo (poppler-utils).\n" +
        "  macOS:        brew install poppler\n" +
        "  Ubuntu/Debian: sudo apt-get install -y poppler-utils\n" +
        "  Fedora/Amazon: sudo dnf install -y poppler-utils\n",
    )
    process.exit(1)
  }
}

async function convert(pdfPath) {
  const name = path.basename(pdfPath, ".pdf")
  const outPath = path.join(OUT_DIR, `${name}.svg`)

  // -f 1 -l 1 → только первая страница
  // -svg      → векторный SVG (не растр)
  await execFileAsync("pdftocairo", ["-svg", "-f", "1", "-l", "1", pdfPath, outPath])

  const { size } = await stat(outPath)
  const kb = (size / 1024).toFixed(1)
  console.log(`[pdf-previews] ${name}.pdf → previews/${name}.svg (${kb} КБ)`)
}

async function main() {
  await ensurePdftocairo()
  await mkdir(OUT_DIR, { recursive: true })

  const entries = await readdir(PDF_DIR)
  const pdfs = entries
    .filter((f) => f.toLowerCase().endsWith(".pdf"))
    .map((f) => path.join(PDF_DIR, f))

  if (pdfs.length === 0) {
    console.warn(`[pdf-previews] В ${PDF_DIR} нет PDF-файлов.`)
    return
  }

  console.log(`[pdf-previews] Найдено PDF: ${pdfs.length}. Генерирую SVG-превью...`)
  for (const pdf of pdfs) {
    try {
      await convert(pdf)
    } catch (err) {
      console.error(`[pdf-previews] Ошибка для ${path.basename(pdf)}:`, err.message)
    }
  }
  console.log(`[pdf-previews] Готово. Превью в ${OUT_DIR}`)
}

main().catch((err) => {
  console.error("[pdf-previews] Непредвиденная ошибка:", err)
  process.exit(1)
})
