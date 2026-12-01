import Foundation
import ImageIO
import UniformTypeIdentifiers

// Called by prepare-gallery.py. ImageIO supports both JPEG and AVIF on macOS.
let jobsURL = URL(fileURLWithPath: CommandLine.arguments[1])
let data = try Data(contentsOf: jobsURL)
let jobs = try JSONSerialization.jsonObject(with: data) as! [[String: String]]
var results: [[String: Any]] = []
for job in jobs {
    let input = URL(fileURLWithPath: job["input"]!)
    let output = URL(fileURLWithPath: job["output"]!)
    guard let source = CGImageSourceCreateWithURL(input as CFURL, nil),
          let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [String: Any],
          let thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 640
          ] as CFDictionary),
          let destination = CGImageDestinationCreateWithURL(output as CFURL, UTType.jpeg.identifier as CFString, 1, nil)
    else { throw NSError(domain: "GalleryThumbnail", code: 1, userInfo: [NSLocalizedDescriptionKey: input.path]) }
    // Do not copy EXIF/GPS metadata to the thumbnail.
    CGImageDestinationAddImage(destination, thumbnail, [
        kCGImageDestinationLossyCompressionQuality: 0.78
    ] as CFDictionary)
    guard CGImageDestinationFinalize(destination) else {
        throw NSError(domain: "GalleryThumbnail", code: 2, userInfo: [NSLocalizedDescriptionKey: output.path])
    }
    results.append([
        "input": input.path,
        "width": properties[kCGImagePropertyPixelWidth as String] ?? 0,
        "height": properties[kCGImagePropertyPixelHeight as String] ?? 0
    ])
}
let result = try JSONSerialization.data(withJSONObject: results, options: [.sortedKeys])
print(String(data: result, encoding: .utf8)!)
