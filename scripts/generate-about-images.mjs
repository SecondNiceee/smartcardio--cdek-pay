import path from "node:path"
import { mkdir } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const outputRoot = path.join(root, "public/images/r")
const widths = [360, 480, 576, 768, 1024, 1140, 1200, 1440, 1560, 3840]
const images = [
  { source: "public/images/about/founder-kirill.png", name: "about-founder" },
  { source: "public/images/about/device-freedom.jpeg", name: "about-freedom" },
  { source: "public/images/about/innovation-exhibition.jpg", name: "about-development" },
]

await Promise.all(
  images.flatMap(({ source, name }) =>
    widths.map(async (width) => {
      const outputDirectory = path.join(outputRoot, String(width))
      const output = path.join(outputDirectory, `${name}.webp`)
      await mkdir(outputDirectory, { recursive: true })
      await sharp(path.join(root, source))
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 82, effort: 5 })
        .toFile(output)
    }),
  ),
)

console.log(`Generated ${images.length * widths.length} responsive company images.`)
