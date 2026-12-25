# Bulk File & Image Downloader

Give it a list of links, or the dataset of another Actor, and it saves the files, prepares the images for your shop or website and hands you a ZIP.

## What it does

- Downloads images, PDFs, video, audio, archives and any other file with a direct link.
- Reads links from another Actor's dataset, including nested fields and lists such as `images.url`.
- Resizes images and converts them to WebP, JPEG, PNG or AVIF. Phone photos are turned the right way up, and transparent areas become white in JPEG.
- Names files from your own data, for example `{field:sku}-{index}` gives `A1-00001.webp`.
- Saves identical files once, even when their links are different.
- Tells you in plain words why a file failed: it does not exist, the site refused access, or the link returned a login page.

## How to use it

1. Paste your links in **File addresses**, or pick a **dataset** and write the name of the field that holds the link.
2. Choose an image format and a maximum size if you want the images converted.
3. Turn on **Create a ZIP** if you want everything in one download.
4. Run it. Try a few links first with **Maximum number of addresses**.

```json
{
  "datasetId": "YOUR_DATASET_ID",
  "urlField": "images.url",
  "fileNameTemplate": "{field:sku}-{index}",
  "imageFormat": "webp",
  "maxWidth": 1600,
  "createZip": true
}
```

## What you get

One row per link:

```json
{
  "index": 1,
  "url": "https://example.com/photo.jpg",
  "status": "saved",
  "fileName": "A1-00001.webp",
  "fileUrl": "https://api.apify.com/v2/key-value-stores/...",
  "contentType": "image/webp",
  "bytes": 48210,
  "originalBytes": 391442,
  "width": 1600,
  "height": 1067,
  "error": null,
  "duplicateOf": null
}
```

`status` is `saved`, `duplicate` or `failed`. The `OUTPUT` record has the totals and the ZIP links.

## Limits

- Links must be direct and public. It does not log in, solve captchas or get around blocks.
- It does not look for files inside web pages.
- Up to 200 MB per file. ZIPs are split at about 100 MB.
- Animated images are saved without changes. SVG and HEIC images are not converted.
- Files are kept for as long as your Apify plan keeps unnamed storage, so download what you need.

Only download files you have the right to use.
