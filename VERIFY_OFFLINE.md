# Offline / Local-processing verification

Image Pipeline Builder is designed for fully local image processing.

## Build-time checks

The standalone verifier requires:

- `connect-src 'none'`
- no unresolved standalone placeholders
- no runtime external script/style imports
- embedded canonical favicon/brand icon

Run on Windows:

```powershell
.\scripts\check-powershell-syntax.ps1
.\scripts\check-repository.ps1
```

Or use:

```bat
build-standalone.bat
```

## Manual runtime check

1. Build `dist/index.html`.
2. Open DevTools → Network.
3. Reload the page.
4. Add two JPEG, PNG or WebP images at once. Check that the count includes both, even while one is queued. Try the fallback picker and a Quick Recipe. A valid image with an empty MIME type should work in all three.
5. Add a second Resize / Output branch and give the Outputs different ZIP subfolders.
6. Insert one or more Appearance / Composition nodes, for example Adjust → Text Watermark, and confirm Before / After reflects that node boundary.
7. Confirm Grayscale / Blur / Sharpen preserve dimensions, outside Border expands dimensions, Rounded Corners creates transparent corners, and Text Watermark changes pixels using a system font.
8. Switch back to an unchanged node Preview and confirm the cache-reuse state appears. Change only a downstream Output setting and confirm an upstream Preview can still be reused.
9. Select Output After and check the encoded size. With a transparent input, compare Preview, a saved image and the files inside the ZIP. JPEG should show white by default and the chosen color after a change. PNG and WebP should preserve alpha.
10. Run the batch and confirm progress and Output rows appear. Cancel Save ZIP once, then enter a new name and inspect the archive and its relative paths. Confirm that no unexpected external network request occurs. Repeat with the network disabled.

Recommended failure check: include one intentionally broken image together with valid images. The broken item should fail independently while valid images continue processing.

## What remains local

- selected image files and input-list metadata
- decoded pixels for the current preview/batch item
- resize results and preview Canvas
- encoded output Blobs and batch result state
- application graph/settings

All effects, Before/After previews, representative Output encodes, batch processing and ZIP packaging run in the browser. The app does not upload images, previews, outputs or generated archives. It uses no analytics, telemetry, cloud storage or external image APIs.

## Recipe / Pipeline JSON / template verification

1. Apply **Main + thumbnail** from Templates and confirm it expands to five ordinary editable nodes with two Outputs.
2. Register the current Pipeline as a named Recipe, then use, update, and delete it from the Recipe library.
3. Save Pipeline JSON under an edited name. Cancel a template replacement, Recipe application and Clear all using Escape, the backdrop and Cancel. Check the graph and images are intact. Then replace the graph, open the JSON and verify the settings, including the JPEG background.
4. Inspect browser local storage: graph/settings may be present, but source image filenames/bytes, Preview snapshots, Batch Blobs, and ZIP bytes must not be persisted.
5. Reopen the page and confirm the graph/settings recover while source images remain unselected.
6. Repeat while DevTools Network is open and confirm no unexpected runtime request occurs.

## Mobile / UX / Accessibility verification

At 390 px and 320 px, verify the Flow / Images / Node / Run bottom navigation, Add-node bottom sheet, long filenames, dialogs, toast placement and floating workspace. The introduction should appear only in Flow. Check that changing tabs preserves the selection, files and results. Switch between English and Japanese after a tab change and after a batch. Check the mobile live region in each language and ensure focus stays on the language button.

Expand About and the full license in Help. Scroll the body to the end and check that Copy version and Close are both reachable. Check for page-level horizontal overflow and controls covered by fixed navigation.

Palette search and the `Ctrl+Enter` / `Command+Enter` Batch shortcut remain browser-local UI behavior and add no external requests.

## UI regression checks

- Confirm the **Fit All** icon is visually distinct from the workspace expand icon.
- Confirm the bottom Flow status row remains fully visible at desktop widths with both side panels open.

1. On desktop, drag a node from the left palette onto the Canvas and confirm it appears near the drop point. Confirm click-to-add still works.
2. Preview square, portrait, and landscape results and confirm the visible Preview preserves their aspect ratio while fitting the stage.
3. Use a saved Quick Recipe that can produce multiple files. Cancel the ZIP name prompt and check that processing did not start. Run again with an edited name. A single successful output downloads directly. Multiple successful outputs download together in the named ZIP.
4. On desktop, confirm the Nodes and Node settings columns share the editor's fixed height and scroll internally when their content is taller.
