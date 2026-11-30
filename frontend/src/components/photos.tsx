"use client"
import Image from "next/image"
import { ImageOff } from "lucide-react"
import { useState } from "react"

export function Photo({ src, alt, sizes, priority }: { src?: string; alt: string; sizes: string; priority?: boolean }) {
  const [failed, setFailed] = useState<string>()
  const remote = /^https:\/\//.test(src || "") ? URL.canParse(src!) && new URL(src!).host === process.env.NEXT_PUBLIC_MACHINE_IMAGE_HOST : false
  const local = /^(\/images\/[A-Za-z0-9_./-]+|\/api\/backend\/uploads\/[A-Za-z0-9_-]+)$/.test(src || "") && !(src || "").includes("..")
  if (!src || src === failed || (!local && !remote)) {
    return <div className="photo-placeholder" role={alt ? "img" : undefined} aria-label={alt ? "Foto no disponible: " + alt : undefined}><ImageOff aria-hidden="true" /></div>
  }
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={src.startsWith("/api/backend/")} onError={() => setFailed(src)} />
}
export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [selected, select] = useState(0)
  return <div className="gallery">
    <div className="photo"><Photo src={images[selected]} alt={name} sizes="(max-width: 660px) 100vw, 60vw" priority /></div>
    {images.length > 1 && <div className="thumbs" aria-label="Galería">{images.map((image, index) =>
      <button key={image + index} type="button" className="thumb" aria-label={"Ver foto " + (index + 1)} aria-pressed={index === selected} onClick={() => select(index)}><Photo src={image} alt="" sizes="83px" /></button>
    )}</div>}
  </div>
}
