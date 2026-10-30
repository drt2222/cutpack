import AppKit
let root=URL(fileURLWithPath:CommandLine.arguments[1])
let files=try FileManager.default.contentsOfDirectory(at:root.appendingPathComponent("public/stickers"),includingPropertiesForKeys:nil).filter{$0.pathExtension=="svg"}
for file in files {
 guard let image=NSImage(contentsOf:file) else {fatalError("Cannot load \(file)")}
 let size=NSSize(width:320,height:360)
 let rep=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:320,pixelsHigh:360,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
 NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:rep)
 image.draw(in:NSRect(origin:.zero,size:size));NSGraphicsContext.restoreGraphicsState()
 try rep.representation(using:.png,properties:[:])!.write(to:root.appendingPathComponent("miniprogram/assets/stickers/"+file.deletingPathExtension().lastPathComponent+".png"))
}
print("Rendered \(files.count) transparent cup stickers.")
