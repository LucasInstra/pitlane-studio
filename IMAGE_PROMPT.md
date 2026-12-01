# Pitlane image prompt

Edit the paragraphs below and keep the headings as written. **Shared** applies to every image. **Final** edits the composition already present in the first input: either the main photo or a sheet assembled from real photos chosen by the studio. `{{view_count}}` is the number of photographed views in that composition. **Preview** is independent. Only the changes selected in the build sheet are included. The server reads this file on each render.

## Shared

Edit the exact vehicle visible in the first image. It is the source of truth for framing, perspective and visible surfaces. Additional images are original photographs of the same car for resolving details; a detail crop is not another composition to render.

Trace the photographed silhouette and panel boundaries. In any visible rear, retain the exact hatch outline, rear glass and wiper, taillight outline and internal segments, bumper inserts, exhaust openings and badge positions. Keep the same generation, trim, doors, grille, glass, decals, accessories and distinguishing marks. Preserve the photographed paint, wheels, tires and ride height except where explicitly changed below. Never substitute a similar vehicle, mirror asymmetric details, or invent lettering to make an unreadable badge legible.

Replace the surroundings with the Pitlane photo studio: seamless neutral light-gray cyclorama, matte gray floor, broad overhead strip softbox and a soft camera-left fill, daylight white balance, natural contact shadows and realistic reflections. Improve lighting without moving the camera, rotating the car, or reconstructing anything outside the photographed frame.

## Final

Edit the first image in place and deliver one landscape 16:9 PNG with exactly {{view_count}} photographed view(s). Keep the entire composition; use any padding for neutral studio surroundings, without cropping or stretching the car. If it is one photo, deliver one photo with no grid. If it is a sheet, keep its existing panels, order, viewing angles and framing. Apply the same build and studio lighting in each panel. Do not generate any extra angle: if the first image does not show the back of the car, the output must not show it either. No captions, graphics, or text overlays.

## Preview

Deliver one studio photograph from the first photo's exact viewing angle. Keep the same visible parts of the car; do not turn it to show an unseen side. No captions, graphics, or text overlays.

## Selected changes

Apply precisely these changes to the vehicle in every view:

### paint.red

Repaint the body panels in deep racing red (#c93735).

### paint.orange

Repaint the body panels in papaya orange (#f07930).

### paint.green

Repaint the body panels in alpine green (#366854).

### paint.blue

Repaint the body panels in cobalt blue (#366ac6).

### paint.silver

Repaint the body panels in light silver (#bdc4cb).

### paint.black

Repaint the body panels in charcoal black (#303238).

### finish.gloss

Give the paint a high-gloss clear coat.

### finish.satin

Give the paint a soft satin finish.

### finish.matte

Give the paint a non-reflective matte finish.

### wheels.five-spoke

Fit matching forged silver five-spoke alloy wheels.

### wheels.mesh

Fit matching silver cross-laced mesh alloy wheels.

### wheels.turbofan

Fit matching silver rally turbofan wheels with radial cooling slots.

### stance.street

Show a modest street drop, about 20 mm below the photographed ride height.

### stance.track

Show a lower track stance, about 35 mm below the photographed ride height.
