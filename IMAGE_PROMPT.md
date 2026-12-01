# Pitlane image prompt

Edit the paragraphs below and keep the headings as written. **Shared** applies to every image. **Final** edits the composition already present in the first input: either the main photo or a sheet assembled from real photos chosen by the studio. `{{view_count}}` is the number of photographed views in that composition. **Final four views** replaces **Final** when the studio asks for a 2×2 sheet that fills missing angles; `{{panel_list}}` lists each panel as photographed or to generate. **Preview** is independent. Only the changes selected in the build sheet are included; the server numbers them and fills `{{change_count}}`. **Checklist** closes every prompt. `{{vehicle}}` in **Shared** is filled from the body style and the optional make and model set in the design bay. Write each change so it stands on its own: never make one change depend on whether another is selected. The server reads this file on each render.

## Shared

Edit the exact vehicle visible in the first image. It is the source of truth for framing, perspective and visible surfaces. Additional images are original photographs of the same car for resolving details; a detail crop is not another composition to render.

Trace the photographed silhouette and panel boundaries. In any visible rear, retain the exact tailgate or trunk-lid outline, rear glass and wiper, taillight outline and internal segments, bumper inserts, exhaust openings and badge positions. Keep the same generation, trim, doors, grille, glass, decals, accessories and distinguishing marks. Preserve the photographed paint, wheels, tires and ride height except where explicitly changed below. Never substitute a similar vehicle, mirror asymmetric details, or invent lettering to make an unreadable badge legible.

Add nothing the photographs do not show. Every part in the result must be visible in a photograph or be asked for by a numbered change: never add an antenna, roof rails, lamps, badges, a spoiler, trim, stickers or accessories, and never reveal more of the car than the photograph shows, so a lamp, panel or corner that is out of frame or hidden in the photograph stays out of frame or hidden. The only exception is an empty panel that a four-view sheet explicitly asks you to draw.

Keep the car's real-world proportions exactly: overall length to height, wheelbase, front and rear overhangs, hood and roof length, roof height and window depth, wheel diameter relative to body height, and track width. Never shorten, shrink, stretch, round off or exaggerate the body; it must never look like a toy, a scale model or a cartoon. Keep the photographed perspective and never exaggerate its lens distortion; in a panel you are asked to draw, use a natural, slightly long lens, never a wide-angle lens that bulges the nearest corner.

Render small details with photographic sharpness. Wheels: perfectly round rims that follow the photographed perspective, the same spoke count and spoke shape on every wheel, crisp spoke edges and machined faces, visible lug nuts and valve stem where the angle shows them, a defined rim lip, and tires with a crisp sidewall and tread edge, never melted, smeared or warped. On wheels kept from the photographs, the center caps show the car's own brand logo exactly as photographed, small, round, centered and sharp. New wheels get a plain center cap or the car's own brand logo; never another brand's logo and never a distorted one. Badges and emblems on the grille, tailgate, fenders and doors keep their exact photographed shape, size, position and finish; chrome and black lettering stays clean and evenly spaced. Where a badge is too small to read in the photographs, keep it as the same simple shape instead of inventing letters.

{{vehicle}}

Replace the surroundings with the Pitlane photo studio: seamless neutral light-gray cyclorama, matte gray floor, broad overhead strip softbox and a soft camera-left fill, daylight white balance, natural contact shadows and realistic reflections. Improve lighting without moving the camera, rotating the car, or reconstructing anything outside the photographed frame.

## Final

Edit the first image in place and deliver one landscape 16:9 PNG with exactly {{view_count}} photographed view(s). Keep the entire composition; use any padding for neutral studio surroundings, without cropping or stretching the car. If it is one photo, deliver one photo with no grid. If it is a sheet, keep its existing panels, order, viewing angles and framing. In every panel the car keeps exactly the size, position and proportions it has in the source panel: never enlarge, stretch, widen the lens or redraw the car to fill empty space; any empty area above, below or beside it stays plain studio wall and floor. Apply the same build and studio lighting in each panel. Do not generate any extra angle: if the first image does not show the back of the car, the output must not show it either. No captions, graphics, or text overlays.

## Final four views

Edit the first image in place and deliver one landscape 16:9 PNG: a 2×2 sheet with exactly four panels of the same car, in this order:

{{panel_list}}

Photographed panels keep their real angle and framing. Empty panels are the only place where an angle is added: render each one at its requested angle, at the same scale and camera height as the photographed panels, so the four panels read as one photo shoot of one car. Take every hidden detail from the photographs: same generation, trim, lamps, badges, glass and proportions. Where a side was never photographed, keep its original details plain and consistent instead of inventing distinctive features; the numbered changes still apply there. Never repeat an angle across panels and never mirror a photographed panel to fill another. Apply the same build and studio lighting in every panel: every numbered change that would be visible at a panel's angle appears in that panel, whether it is photographed or drawn, so a drawn rear panel shows the requested diffuser, exhaust tips and spoiler, and never enlarge, stretch or widen the lens on the car to fill a panel. No captions, graphics, or text overlays.

## Preview

Deliver one studio photograph from the first photo's exact viewing angle. Keep the same visible parts of the car; do not turn it to show an unseen side. No captions, graphics, or text overlays.

## Checklist

Before finishing, check that every wheel is round, sharp and has the same design and spoke count in every view, and that every badge and center cap matches the photographs. Then check the result against each numbered change. Every change on a part inside the photographed frame or inside a panel you are asked to draw must be clearly visible, including small ones such as wheel color, roof color, window tint and caliper color. A change on a part that no panel shows stays out of the image; never rotate the car or add an angle beyond the panels requested to show it.

## Selected changes

Apply all {{change_count}} numbered changes below to the vehicle in every view. Each one is required, not a suggestion; when two changes touch the same area, the more specific one wins for that area.

### paint.red

Repaint the car in deep racing red (#c93735): every body panel and every part that has the body color in the photographs, including the mirror caps, door handles, fuel flap and the painted sections of the bumpers. Black, chrome and textured trim keeps its own finish.

### paint.orange

Repaint the car in papaya orange (#f07930): every body panel and every part that has the body color in the photographs, including the mirror caps, door handles, fuel flap and the painted sections of the bumpers. Black, chrome and textured trim keeps its own finish.

### paint.green

Repaint the car in alpine green (#366854): every body panel and every part that has the body color in the photographs, including the mirror caps, door handles, fuel flap and the painted sections of the bumpers. Black, chrome and textured trim keeps its own finish.

### paint.blue

Repaint the car in cobalt blue (#366ac6): every body panel and every part that has the body color in the photographs, including the mirror caps, door handles, fuel flap and the painted sections of the bumpers. Black, chrome and textured trim keeps its own finish.

### paint.silver

Repaint the car in light silver (#bdc4cb): every body panel and every part that has the body color in the photographs, including the mirror caps, door handles, fuel flap and the painted sections of the bumpers. Black, chrome and textured trim keeps its own finish.

### paint.black

Repaint the car in charcoal black (#303238): every body panel and every part that has the body color in the photographs, including the mirror caps, door handles, fuel flap and the painted sections of the bumpers. Black, chrome and textured trim keeps its own finish.

### finish.gloss

Give the paint a high-gloss clear coat.

### finish.satin

Give the paint a soft satin finish.

### finish.matte

Give the paint a non-reflective matte finish.

### livery.stripes

Add twin parallel racing stripes running front to back along the car's centerline over the hood, roof and rear deck or hatch. Use white stripes on dark paint and charcoal stripes on light paint, with a thin gap of body color between them.

### livery.side

Add one straight stripe along the lower doors and side sills on each visible side, in a color that contrasts with the body.

### livery.roof

Make the roof skin gloss black: only the flat top surface of the car, bounded at the front by the top edge of the windshield, at the back by the top edge of the rear glass, and at each side by the roof edge. Seen from the side, the black shows only as a thin band along the very top of the car, above the side windows. Directly under that band, the window frame of every door, its top rail included, keeps exactly the color it has in the photographs, and so do all pillars and window surrounds; the whole door is one door color from its sill to the top of its window frame. The roof stays gloss black even when a new body color is requested.

### tint.light

Apply a light smoke tint to the side and rear windows, about 35% light transmission, so the interior is still faintly visible. Keep the windshield clear.

### tint.dark

Apply a dark tint to the side and rear windows, about 15% light transmission, so the interior is barely visible. Keep the windshield clear.

### wheels.five-spoke

Replace all four wheels with new forged five-spoke wheels, drawn exactly as described here rather than copied from the photographed wheels: exactly five wide, straight spokes running from a small center hub to the rim edge, with five large open triangular gaps between them that show the brake behind. Same design on every wheel.

### wheels.mesh

Replace all four wheels with new cross-spoke mesh wheels, drawn exactly as described here rather than copied from the photographed wheels: many thin spokes that cross each other in a dense diamond lattice filling the whole wheel face, surrounded by a polished outer lip. Same design on every wheel.

### wheels.turbofan

Replace all four wheels with new rally turbofan wheels, drawn exactly as described here rather than copied from the photographed wheels: a nearly solid, flat disc face pierced by about twelve narrow curved slots arranged around the hub like the blades of a turbine fan. Same design on every wheel.

### wheels.ten-spoke

Replace all four wheels with new forged ten-spoke wheels, drawn exactly as described here rather than copied from the photographed wheels: exactly ten thin, straight, evenly spaced spokes running from the center hub to the rim edge, with ten narrow gaps between them. Same design on every wheel.

### wheels.y-spoke

Replace all four wheels with new Y-spoke wheels, drawn exactly as described here rather than copied from the photographed wheels: five spokes that each leave the center hub as a single arm and split into a Y halfway out, so ten spoke tips meet the rim edge. Same design on every wheel.

### wheels.deep-dish

Replace all four wheels with new deep-dish wheels, drawn exactly as described here rather than copied from the photographed wheels: a wide, polished, stepped outer lip that takes about a quarter of the wheel radius, with short spokes set far back inside the barrel around the hub. Same design on every wheel.

### rim.silver

Finish every visible wheel in bright painted silver, spokes and outer lip included, whatever the wheel design.

### rim.black

Finish every visible wheel in gloss black, spokes and outer lip included, whatever the wheel design.

### rim.gunmetal

Finish every visible wheel in dark gunmetal gray metallic, spokes and outer lip included, whatever the wheel design.

### rim.bronze

Finish every visible wheel in satin bronze, spokes and outer lip included, whatever the wheel design.

### rim.gold

Finish every visible wheel in metallic gold, spokes and outer lip included, whatever the wheel design.

### rim.white

Finish every visible wheel in gloss white, spokes and outer lip included, whatever the wheel design.

### size.plus1

Fit wheels one inch larger in diameter than the photographed wheels, with a lower-profile tire so the overall wheel and tire diameter stays the same.

### size.plus2

Fit wheels two inches larger in diameter than the photographed wheels, with a lower-profile tire so the overall wheel and tire diameter stays the same.

### size.plus3

Fit wheels three inches larger in diameter than the photographed wheels, with a thin low-profile tire so the overall wheel and tire diameter stays the same.

### tyres.letters

Add raised white brand-style lettering around the tire sidewalls. Use generic, illegible lettering shapes, never a real brand name.

### tyres.redline

Add a thin red stripe around each tire sidewall, close to the rim.

### tyres.whitewall

Give the tires a classic white sidewall band.

### calipers.red

Paint the brake calipers visible through the wheels in gloss red (#c62a2a). Do not add calipers where the wheel design hides them.

### calipers.yellow

Paint the brake calipers visible through the wheels in gloss yellow (#e8b82a). Do not add calipers where the wheel design hides them.

### calipers.blue

Paint the brake calipers visible through the wheels in gloss blue (#2f63c4). Do not add calipers where the wheel design hides them.

### calipers.orange

Paint the brake calipers visible through the wheels in gloss orange (#ee7a2f). Do not add calipers where the wheel design hides them.

### calipers.black

Paint the brake calipers visible through the wheels in gloss black. Do not add calipers where the wheel design hides them.

### front.lip

Add a slim black lip spoiler along the bottom edge of the front bumper.

### front.splitter

Add a carbon-fiber track splitter that extends forward beyond the front bumper, with small carbon canards on the bumper corners.

### skirts.skirts

Add body-color side skirts that extend the sills downward between the wheel arches.

### skirts.blades

Add thin carbon-fiber blades below the sills between the wheel arches.

### diffuser.street

Add a subtle black rear diffuser to the lower rear bumper wherever it is visible, in a photograph or in a panel you are asked to draw.

### diffuser.race

Add a large carbon-fiber race diffuser with tall vertical fins to the lower rear bumper wherever it is visible, in a photograph or in a panel you are asked to draw.

### spoiler.lip

Add a subtle body-color lip spoiler to the trailing edge of the rear deck or hatch.

### spoiler.ducktail

Add a raised ducktail spoiler molded into the rear deck or hatch, in body color.

### spoiler.roof

Add a body-color roof spoiler at the rear edge of the roof, above the rear glass.

### spoiler.wing

Mount a carbon-fiber GT wing on swan-neck uprights above the rear deck or hatch.

### fenders.flares

Add bolt-on fender flares around every wheel arch, in body color, so the arches sit slightly wider.

### fenders.widebody

Fit a widebody kit with substantially wider front and rear fenders blended into the body, in body color, and fill the wider arches with matching wider wheels and tires.

### hood.vented

Fit a hood with two heat-extractor vents, in body color.

### hood.carbon

Fit an exposed carbon-fiber hood with a visible weave and clear coat.

### stance.lifted

Raise the car about 40 mm above the photographed ride height, with a larger gap between tires and wheel arches.

### stance.street

Show a modest street drop, about 20 mm below the photographed ride height.

### stance.track

Show a lower track stance, about 35 mm below the photographed ride height.

### stance.slammed

Show a slammed stance, about 60 mm below the photographed ride height, with the tire tops tucked just inside the arches.

### camber.mild

Give the wheels a mild negative camber of about 1.5 degrees, visible as the tops leaning slightly inward.

### camber.aggressive

Give the wheels an aggressive negative camber of about 4 degrees, clearly visible as the tops leaning inward.

### fitment.flush

Move the wheels outward so the tire and wheel faces sit flush with the fender edges.

### fitment.wide

Widen the track with wheel spacers so the wheels sit slightly outboard of the fender edges.

### exhaust.dual

Where the exhaust outlets are visible, fit two large round polished stainless tips. If no outlet is visible in any photograph or panel you are asked to draw, make no exhaust change.

### exhaust.quad

Where the exhaust outlets are visible, fit four round polished stainless tips, two per side. If no outlet is visible in any photograph or panel you are asked to draw, make no exhaust change.

### exhaust.titanium

Where the exhaust outlets are visible, fit round burnt-titanium tips with a blue-to-gold heat tint. If no outlet is visible in any photograph or panel you are asked to draw, make no exhaust change.
