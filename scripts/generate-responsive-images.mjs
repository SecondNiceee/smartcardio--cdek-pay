import { mkdir, readdir } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { logger } from "./logger.js"

const widths = [360, 480, 576, 768, 1024, 1140, 1200, 1440, 1560, 3840]
const sourceDirectory = path.resolve("src-images")
const outputDirectory = path.resolve("public/images/r")
const supportedExtensions = new Set([".jpg", ".jpeg", ".png"])

const files = (await readdir(sourceDirectory)).filter((file) =>
  supportedExtensions.has(path.extname(file).toLowerCase()),
)

await Promise.all(
  files.flatMap((file) => {
    const name = path.parse(file).name

    return widths.map(async (width) => {
      const destinationDirectory = path.join(outputDirectory, String(width))
      await mkdir(destinationDirectory, { recursive: true })

      await sharp(path.join(sourceDirectory, file))
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 90, effort: 6 })
        .toFile(path.join(destinationDirectory, `${name}.webp`))
    })
  }),
)

logger.log(`Generated responsive WebP images for ${files.length} source files.`)
