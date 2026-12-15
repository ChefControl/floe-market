# Floe Market graphics plan

> **Scope update for winter01** — Desktop only. Use 1280 × 720 and 1920 × 1080, keyboard and mouse. This replaces all phone, touch, portrait and mobile performance requirements below. Original framing observations remain historical context.

**15 December 2026 · Proposed sequence**

Branch `feature/game-graphics-look-uplift` · Original study `ccb0dc8`

## Overview

Make the work easy to follow at playing distance. A new player should be able to find their character, see what they carry and know where it goes next.

### Start with the busiest walk

Follow the player past the front stools at Floe Sushi with a full stack of food. The conveyor is already easy to see. The flags can hide the player during a handoff. Resolve that overlap before adding more detail to the room.

> **Production decision.** Keep Three.js for the live world. Use Blender where a stronger silhouette helps at game scale. Keep responsive surfaces, item movement, crowds and interaction cues in code.

### Reading order

- [Study findings](#what-made-the-original-game-work) and [the winter pass](#what-the-winter-pass-established)
- [Visibility problem](#where-the-player-gets-lost) and [first comparison](#one-walk-past-the-conveyor)
- [Cast](#one-cast-across-four-seasons), [market](#follow-the-catch-to-the-till), [restaurant](#keep-the-oval-easy-to-read), [farm](#keep-the-hillside-recognisable), [cellar](#the-crowd-shows-the-score) and [interface](#what-players-should-see-change)
- [Asset workflow](#what-belongs-in-blender), [performance](#what-the-phone-has-to-sustain), [delivery order](#what-to-build-and-when-to-stop) and [review](#how-to-review-each-delivery)

## What made the original game work

Floe Market feels like a working miniature. Rounded figures and painted timber give it warmth. A growing stack, a moving plate or a fan changing colours shows how the business is doing.

### Decisions from the original study

| What we saw | What to keep or improve |
| --- | --- |
| Winter shoreline | The white bank lost depth against the bright sky. Use cool shade under snow caps and vary the bank outline. Leave the walking surface quiet. |
| Dinner service | The belt reads clearly at dusk. Flags, red stools and a warm coat overlap at its near edge. Protect the character before changing the belt or lighting. |
| Farm and spring | Uneven rock, straight irrigation channels and repeating plots distinguish the landscape from the work area. Keep the route legible as snow replaces moss. |
| Fight night | Orange and purple supporters show the score in the room. The gold ring anchors the action. Preserve both signals when refining the crowd. |
| The Undertow | Velvet stands out against dark boards and burgundy curtains. Reserve the brightest pink for the performer and keep other glows local. |

### Colour anchors before lighting

From `src/palette.ts` before lighting · Ice `#D5ECF5` · Shallows `#36BEDB` · Sea `#1E8FC0` · Deck `#C3875D` · Lacquer `#D8394B` · Gold `#F2C14E`

Use broad areas of painted colour and softened edges. Reserve fine grain and small highlights for things the player handles. Keep a warm figure against a cool shore, a pale belt against dark boards and a gold ring against a subdued crowd. Check these contrasts at gameplay zoom before adding texture.

**Study sources**

[src/palette.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/palette.ts) · [src/stage.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/stage.ts) · [src/season.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/season.ts) · [src/hall.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/hall.ts) · [src/swarm.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/swarm.ts) · [src/cellar.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/cellar.ts)

## What the winter pass established

The original study predates the models. The concept set a visual target. The current branch shows which parts of that target work while the market is running.

### Implemented on the branch

The hooded winter figure, separate sleeves and boots, whole fish, counter, bench and ice tray come from Blender. The dock keeps its board pattern. Snow drifts, grain, pegs, wakes and longer shadows give the edges more definition.

Everyone wearing the new hooded parka stands at 90% scale, including customers. Seated drivers still fit the sled. The carrying height follows the hands while the spacing between slices stays fixed. Other clothing retains its own sizing.

> **Evidence so far.** The build passed and browser previews covered carrying, wardrobe changes, seasons and graphics switches. The winter pass still needs a matched performance comparison, a full regression run and a physical phone review.

**Branch files**

`docs/graphics.md` · `src/dockModels.ts` · `src/characters.ts` · `src/holder.ts` · `src/fishModel.ts` · `src/props.ts`

## Where the player gets lost

On the dock, open boards frame the player. At the belt, a coat, a red stool, the flags and a waiting customer can all occupy the same few pixels.

In the original 393 × 852 browser captures, the autumn flag line cuts across the character at the middle stools. Winter adds a busy queue and order bubbles. Both crossings need a check in motion.

### Keep the existing camera

Portrait mode already pulls the camera back 28% and changes the field of view from 40° to 46°. Pulling farther back would make food and faces smaller everywhere.

### Treat the obstruction locally

Keep the flags as a visible marketing upgrade. Soften only the cloth that passes between the camera and the player. Leave the belt, stools and floor fixed for this comparison.

> **Test the cause first.** Temporarily hide only the cloth in a local preview and repeat the crossing. If the player stays hidden, check the string, stools and passing customers before coding a fade.

**Study sources**

[src/render.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/render.ts) · [src/main.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/main.ts) · [src/hall.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/hall.ts) · [src/ads.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/ads.ts) · [src/ui.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/ui.ts)

## One walk past the conveyor

Deliver a small, reversible High graphics change. The decision is whether the player can stay visible during service without losing the flags or making the phone work harder.

### Set up the comparison

Start the isolated demo with `VITE_FUGU_DEMO=1 npm run dev -- --mode demo --port 5177 --strictPort`. Select Stage 2 and High. Dismiss the event overlay. Capture a Low comparison to check the shared artwork.

1. **Reproduce the overlap.** Use the upgraded hall with the world flags unlocked. Enter through the red gate, trace the near side of the belt past the middle stools, turn towards the kitchen and walk back. Mark where the flag line first covers the head or stack.

2. **Record a fair comparison.** Capture the current branch before editing. Use the same progress, outfit, camera, route and customer load for each pair. Keep the original study as visual context. Record normal-speed clips and stills at entry, overlap and exit.

3. **Keep the flags together.** In `ads.ts`, each quality version bakes its flags into one mesh. They share a material and atlas. Give High its own material for the effect. Keep the atlas and one batched strip. A material-wide opacity change would dim every flag.

4. **Limit the fade.** Project the visible head, torso and top of the carried stack into the view. On the High flag mesh, soften only foreground cloth crossing that area. Ease the effect in and out as the player turns. Check depth, edges, string and pegs.

5. **Check interruptions.** Restore the full strip after passing, changing quality or leaving the hall. Try a camera close-up, a purchase celebration and a direction reversal. Reuse camera data and avoid measuring the page layout every frame.

### Eight matched pairs for the first review

| Variable | Values to record |
| --- | --- |
| View | 1280 × 720 desktop and 393 × 852 portrait. Use the normal gameplay camera. |
| Season | Autumn, where the overlap was first documented, and winter, with the raised hood. |
| Load | Empty hands and a full stack. Use both directions in each clip. |

> **Accept when** all eight pairs keep the player and load identifiable. Unrelated flags, plates and orders stay visible. Check for flicker and repeat the busy walk on Auto to rule out a new downgrade.

If a local fade leaves holes, breaks sorting or costs too much, revert it. Compare a slightly higher flag line as a separate proposal. Only revisit stool contrast if the player still disappears with the cloth out of the way.

**Study sources**

[src/ads.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/ads.ts) · [src/propsAds.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/propsAds.ts) · [src/hall.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/hall.ts) · [src/main.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/main.ts) · [src/batch.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/batch.ts) · [src/render.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/render.ts)

## One cast across four seasons

At walking distance, the coat and hat identify a person. In the wardrobe, their eyes, hair and expression matter. Both views must work with the same character.

### Build the spring outfit first

Fit one spring outfit to the existing shoulder and hip pivots. Review it beside the winter figure at normal zoom before repeating the design. Keep seasonal pieces interchangeable so a new outfit does not require a new animation system.

| Order | Model work | Review in motion |
| --- | --- | --- |
| Spring | Light jacket, cuff, cap and clear hairline. Include the bare-head wardrobe view. | Test short and long hair, glasses, beard, skin tones and both body builds. |
| Summer | Short sleeves, bare forearms, shorts, hat or shades. | Check wrists and knees in stride. Follow a handoff against grass and warm wood. |
| Autumn | Round knit hat and layered collar. Use a scarf to separate head and chest. | Repeat the flag walk. Keep the hat, scarf and carried food distinct in amber light. |
| Winter variants | Fit bobble hat, ear muffs and trapper hat to the proven winter proportions. | Compare each with the 90% parka. Check that no hat hides a chosen expression. |
| Work uniforms | Refine chef whites, server clothing and the farmer’s straw hat by role. | Check growing chef hats, training bands and tools. Preserve the role cues in a queue. |

> **Shared pose check.** Line up the player, runner and customer. Walk, turn, stop, breathe, carry and unload. Keep the foot planted and the bottom item against the mittens. Verify a saved outfit after a season change and reload.

**Study sources**

[src/characters.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/characters.ts) · [src/wardrobe.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/wardrobe.ts) · [src/customize.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/customize.ts) · [src/holder.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/holder.ts) · [src/runner.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/runner.ts) · [src/looks.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/looks.ts)

## Follow the catch to the till

The most useful new detail shows what happens to a fish. Keep the centre of the deck open from the first tutorial arrow through the last market upgrade.

### Keep the rhythm of the catch

| Beat | Existing behaviour | Art check |
| --- | --- | --- |
| Swim | A separate tail turns as the fish swims and dives. | Gold fins break the water. Wakes stop when the fish leaves the surface. |
| Land | One flip over 0.60 s, then 0.26 s of squash and recovery. | The belly rests on the board. Each cut runs across the body. |
| Cut | Three cuts shorten the fish. Slices fly to the ice. | Eyes and fins disappear with each cut. Check that no parts float beyond the edge. |
| Carry | The stack grows one slice at a time. | Check one, half and full loads on both carriers. Keep the slice spacing and capacities. |

### Finish the work area in order

Start with the pail beside the bench. Compare a rolled metal rim, blue enamel and a legible handle against the existing version. Then inspect the fishing pad, line, post caps and rope from normal zoom. Keep the cheaper version wherever the difference disappears.

Check the walk-up and sled counters with goods, cash and the upgraded price board. Preserve the board joints, pier ramp, counter footprints, item slots and clear path to the boat. Do one fresh game and one fully upgraded market.

> **Stop when** the first destination is obvious and the player can trace the catch through all four beats. A new prop should earn its place in that sequence.

**Study sources**

[src/world.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/world.ts) · [src/props.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/props.ts) · [src/stations.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/stations.ts) · [src/fishing.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/fishing.ts) · [src/fishModel.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/fishModel.ts) · [src/items.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/items.ts) · [src/counters.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/counters.ts)

## Keep the oval easy to read

The belt is already an excellent landmark. Use the next model work to make the handoff from kitchen to chef to customer easier to see around it.

1. **Review the flags first.** Keep a matched recording of the accepted walk. Replay it after each material change so a brighter surface cannot quietly undo the visibility improvement.

2. **Build one service station.** Try one counter section, one stool and one plate at the existing heights. Use a restrained lacquer edge, a matte worktop and a pale plate rim. Put a chef and a waiting diner on opposite sides.

3. **Follow one dish.** Read the order, watch the chef take the item, track it around both bends and observe the customer receiving it. Repeat in a full queue with different dishes and a nearly expired order.

4. **Expand only after review.** Repeat approved pieces along the belt using shared geometry. Keep plate movement in code. Extend the treatment to the kitchen line, serving ledge, takeout window and garden tables.

> **Keep the evening light.** Let screens and lanterns outline the room. If a red stool still swallows the player, try a darker seat edge on one stool first. Keep paper screens below the brightness of order symbols.

**Study sources**

[src/restaurant.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/restaurant.ts) · [src/propsKitchen.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/propsKitchen.ts) · [src/propsHall.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/propsHall.ts) · [src/hall.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/hall.ts) · [src/stage.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/stage.ts) · [src/bubble.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/bubble.ts)

## Keep the hillside recognisable

The rice terraces show what seasonal art can do well. Players can still follow the same water channel when white caps replace moss and blossom.

### Start with one length of channel

Take a view from the pool to the first field. Compare a rounded stone lip, a dark wet edge and one warm lantern against the original. Keep the water moving through it. Repeat down the slope only if the direction of flow is easier to see.

| Season | Visual work | What must stay clear |
| --- | --- | --- |
| Winter | Cool blue shade beneath rounded snow. Warm timber and lanterns at working edges. | Break up white-on-white banks. Keep the full width of paths and pier visible. |
| Spring | Patchy moss, young grass and sparse petals. Keep blossom away from active markers. | The water source, irrigation cuts and new crop rows remain distinct. |
| Summer | Deeper foliage, bare bank edges and restrained highlights on the channels. | Identify ripe rows, staff and the collection point without a snow edge. |
| Autumn | Gold leaves against cooler water. Keep leaf scatter light near busy paths. | Separate warm sleeves and orange leaves from purchase pads and ripe rice. |

Film the six-second scenery blend at each boundary. The game changes season every five minutes of play. Watch the shelter edges, water line, paths, clothing swap and exposed ground for a one-frame flash or a floating prop.

> **Later, by location.** Review the wheel, shed and sacks on one rice delivery. Then check the quay at boat arrival, the salon during a game and the beach during a rally. These later views need their own baseline captures before commissioning new models.

**Study sources**

[src/farm.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/farm.ts) · [src/propsFarm.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/propsFarm.ts) · [src/propsSpring.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/propsSpring.ts) · [src/shed.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/shed.ts) · [src/season.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/season.ts) · [src/casino.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/casino.ts) · [src/casinoSalon.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/casinoSalon.ts) · [src/beach.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/beach.ts)

## The crowd shows the score

The arena and the Undertow have different focal points. In the arena, attention moves between the ring and the fans. In the club, it belongs to the performer.

### The Dohyo Below

Compare the empty ring with a full rush. Give the rope enough relief to frame both fighters. Keep the fans instanced and their team colours visible as each bowl arrives.

Track a bowl to a supporter, then compare their shirt with the score strip. Check a low-angle finish for a clear fighter silhouette through the effects.

### Soup service and the Undertow

Keep the stew matte so the pour line stays visible. Check the foam, spreading seasoning, heat bubbles and ingredient targets in the cooking close-up.

**The Undertow.** Keep the pink singer in front of the burgundy curtain. Use small brass highlights and narrow cyan edges to separate instruments from the black boards. Check the door, bar and tables from the entrance, then watch the band through a full phrase.

> **Review both rooms.** Profile the crowd rush and the club separately. Cross the hatch both ways. Check that the hidden level stays out of the render and that the existing off-level simulation and earnings rules still hold.

**Study sources**

[src/cellar.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/cellar.ts) · [src/ringKitchen.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/ringKitchen.ts) · [src/chanko.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/chanko.ts) · [src/dohyo.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/dohyo.ts) · [src/swarm.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/swarm.ts) · [src/gong.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/gong.ts) · [src/club.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/club.ts) · [src/levelCull.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/levelCull.ts)

## What players should see change

A successful action leaves evidence in the world. Keep short effects for the moment of change and durable details for what the player has earned.

| Player action | Immediate feedback | What remains afterwards |
| --- | --- | --- |
| Catch and sell | Splash, flip, a short landing and slices moving to the tray. | A visible stack changes hands. The player can see what is left to sell. |
| Buy an upgrade | The object overshoots and settles over 0.45 s. The camera may move closer. | The price board gains a star, a campaign appears or a new work station opens. |
| Train the crew | The purchase draws attention to the changed person. | A coloured headband records market training. Taller chef hats show kitchen staffing. |
| Add a special | The kitchen receives a new illustrated menu tag. | The set of tags still reads as a collection from the service aisle. |
| Feed a supporter | The bowl arrives and a shirt changes colour. | The audience and score strip agree. Movement and counts reinforce the two team colours. |

### Interface rules for every scene

- **On the floor.** Keep circles for actions and squares for purchases. Align the pad with the deck and turn the symbol towards the camera. Check the gold tutorial arrow and the hold-to-buy progress ring over new wood grain.

- **Over a customer.** Keep the item icon, requested quantity and shrinking patience ring clear. Inspect the worst queue with a fully loaded worker passing behind. Keep important targets out from under the thumb controls.

- **On the screen.** Keep the HTML interface separate from WebGL. Use the existing Baloo 2 labels, dark ink, white pills and Bungee fight lettering. Keep the button press response and the base, casino, fight and cooking skins.

- **In motion.** Idle breathing, steam, water and clouds can overlap. Let one event dominate a purchase or fight finish. Respect reduced motion. Check that keyboard and touch players can follow a transition without relying on a camera shake or a colour change.

> **Review question.** Pause just after an upgrade and cover the money display. Can a viewer tell what changed, where the next item goes and which character they control?

**Study sources**

[src/looks.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/looks.ts) · [src/pop.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/pop.ts) · [src/spotlight.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/spotlight.ts) · [src/decals.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/decals.ts) · [src/bubble.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/bubble.ts) · [src/uiKit.css](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/uiKit.css) · [src/ui.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/ui.ts) · [src/epicFx.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/epicFx.ts)

## What belongs in Blender

Spend modelling time where the outline, the pose or the way objects touch improves play. Keep systems that respond to weather, crowds and orders under game control.

| Choose | Use it for | How the game draws it |
| --- | --- | --- |
| Blender models | Bodies, clothing, fish, signature tools, work surfaces and distinctive furniture. | Export named parts. Reuse geometry, wardrobe paint, character joints and static batches. |
| Procedural geometry | Board runs, fences, paths, roof spans, seasonal layers and repeated fittings. | Keep the layout rules. Bake nearby pieces by material. Use instances for repeated moving objects. |
| Live surfaces | Waves, wakes, steam, stew, snow, cooking cues, shadows and cloth visibility. | Use shared shaders, effect pools or small masks. Keep simulation time in game code. |
| Canvas and HTML | Food markings, world icons, prices, orders, menus, settings and tutorials. | Keep the existing drawing and UI systems. Let a price or quantity change without a model export. |

### From source file to working asset

1. **Block out at real size.** Record footprint, contact height, orientation, material slots, pivot and moving parts. Test a plain shape at gameplay zoom. The cutting surface is 0.78 m above the deck.

2. **Prepare the editable source.** Use one named collection per rigid part with its origin recorded. The figure faces Blender minus Y with feet at Z = 0. The fish points along +X. Keep the tail separate at its x = -0.6 m pivot.

3. **Export and verify.** Use Blender 5.2 and the command in `docs/graphics.md`. Reopen the saved source and export again. Inspect indexed geometry, normals, paint names, axes, bounds and expected file size.

4. **Fit into the existing renderer.** Match the painted Lambert surfaces and existing colour convention. Check the same chip in day, dusk and cellar light. Keep face options, joint pivots, clipping and handoff heights.

5. **Ship a reversible unit.** Keep the editable source and GLB together in the change. Reuse the built-in shapes if loading fails. If a later location adds startup cost, split that location into a separate load and measure the transition.

> **Current reference.** The game asset is about 354 KB. The earlier 4.2 MB diorama is a composition study. Use the small game asset as the starting example for the next delivery.

**Branch files**

`art/dock.blend` · `scripts/export-dock.py` · `src/models/dock.glb` · `src/dockModels.ts` · `src/boot.ts`

## What the phone has to sustain

Recheck the busy hall targets on this branch. Aim for 55 to 60 fps on iPhone 16 High without an Auto drop and 60 fps on desktop High and Low at 4× CPU slowdown.

### Three original frames, including shadows

Original High frames, approximately 233,000 triangles at the winter dock, 763,000 during dinner and 816,000 in a fight rush, including shadows.

Approximate triangles in individual High frames from the original study. The camera and activity differ. Use them to choose demanding scenes. Only matched recordings can show a regression.

| Mode | What must survive |
| --- | --- |
| High | Keep the rounded forms, seasonal layers and motion. Check for a single skinned character mesh plus its shadow, shared fish pieces and instanced crowds. |
| Low | Keep the established upstairs layout, painted pattern and simplified shapes. Preserve the cellar’s cheaper lighting with four nearby lamps. Check a cold start as well as a switch. |
| Potato | Use the simplified presentation, two cellar lamps, no cast shadows and the 30 fps cap. Confirm no dock GLB fetch on a fresh Potato load. Verify the reload prompt when switching. |
| Auto | Four bad two-second windows out of five cause a drop. On High, watch for below 50 fps, p95 over 25 ms or p99 over 50 ms. On Low, watch for below 25 fps or p95 over 50 ms. |

### Repeatable measurement

Match camera, season and upgrades. Allow 20 seconds for customers. Run each build three times for 30 seconds on an idle machine, at normal speed, then at 4× slowdown. Repeat on the phone. Log p90, p95 and p99 frame times, draw calls, triangles with shadows, startup time and bytes transferred.

If a change repeatedly adds slow frames or a new quality drop, disable that change first. Inspect transparent draws, shadow casters and new per-frame allocations before reducing visible detail. Retain the 12 m scenery batches, pooled items and separate instanced crowd materials.

Report the median and keep the slowest trace. Lock High, then replay on Auto. Compare the same device and resolution. Report emulator and real phone results separately.

> **One loading risk.** Low also requests the dock GLB for later switching. Time a cold load. Try a slow or missing asset and confirm that the market remains playable.

**Study sources**

[docs/graphics.md](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/docs/graphics.md) · [src/graphics.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/graphics.ts) · [src/batch.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/batch.ts) · [src/pooled.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/pooled.ts) · [src/levelCull.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/levelCull.ts) · [src/swarm.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/swarm.ts) · [src/render.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/src/render.ts)

## What to build, and when to stop

Work in reviewable changes. Finish one playable example and compare it with the preceding build before producing a whole set. The sequence below is proposed, with no fixed dates.

| Order | Deliverable | Decision to advance |
| --- | --- | --- |
| 0 · Record | Capture the current branch, starting with the hall, market, crowd and club. Save camera, load, season, device and build ID. | A reviewer can reproduce each shot. Record performance separately from the original study. |
| 1 · Visibility | One local flag treatment and eight matched before-and-after pairs. No new restaurant meshes in this change. | Approve the walk at normal speed on a phone. Revert or adjust the treatment if it costs visibility elsewhere. |
| 2 · Wardrobe | One spring figure and a winter comparison, then summer, autumn and winter variants. | Check all four season changes, a saved look, tools and stacks. Approve the shared body proportions first. |
| 3 · Market | Pail and work surface trial. Inspect the counters, equipment and quay at first catch and after upgrades. | The route and item contacts remain clear. Drop new details that only show in close-ups. |
| 4 · Restaurant | One stool, plate and service station. Extend to kitchen, chefs, garden and takeout only after the sample works. | Repeat the flag walk with the updated wardrobe and a full dinner service. Meet the phone target. |
| 5 · Landscape | Spring channel and winter comparison, then remaining terrace details. Capture the secondary locations before extending scope. | Check a rice delivery and every season boundary. Defer the yacht and beach if the existing views already work. |
| 6 · Cellar | Ring and crowd first. Then pot, service area and club. Keep these reviews separate. | Compare a gong, rush, win, cooking round, club performance and hatch return. Preserve score and level isolation. |
| 7 · Release | Run the shared regression and device checks. Assemble comparison images, motion clips and the change log. | Resolve blockers or remove the affected asset. Record outstanding risks and the accepted fallback. |

### If time is limited

Finish the hall walk, the spring figure and a representative delivery from catch to sale. Keep the existing appearance in unreviewed areas. Leave small hardware, secondary interiors and additional effects for a later pass.

> **First action.** Capture the eight baseline walks before changing the flags. This gives the next code change a clear comparison and a clear stopping point.

## How to review each delivery

Review in motion at normal zoom first. Use a close-up to diagnose a problem. Save the comparison with the change so the next artist can repeat it.

### What to capture

| Scene | Comparison to keep |
| --- | --- |
| Market | Fresh tutorial and busy dock, winter and summer. Follow a fish from swimming to sale. Show the player, worker and customer together with empty and full hands. |
| Restaurant | The eight flag-route pairs, busy dinner after 20 seconds, a plate crossing both turns, a nearly expired order and an upgrade under the roof. |
| Seasons | Wardrobe close-up and normal walk, all four transitions, farm channel, a delivery and a return from the cellar. |
| Cellar | Empty ring, largest available rush, finishing moment, cooking controls, a fan changing sides, band performance and both hatch directions. |

### Before calling it ready

- **Art review.** Match the viewpoint, lighting, outfit and load. Supply before and after pictures on desktop and portrait, High and Low, winter and summer where applicable. Add short clips for moving changes. Label concept art and real gameplay separately.

- **Engineering review.** Run `npm run build` and `npm test`. Review the graphics, eyecandy, people, wardrobe and Stage 3 coverage. Stub-renderer tests cannot catch a hidden player. Inspect rendered frames too.

- **Game state.** Compare the same seeded orders, catches and customers with the GLB available, missing and skipped. Use isolated scenery randomness. Verify saves, upgrades, input, collision boundaries, stack capacities and stage transitions.

- **Device review.** Record device, browser, viewport, quality, frame times and any Auto drop. Use the isolated demo in `docs/mobile-testing.md`. Have the owner review a real phone before accepting mobile performance.

> **Record the decision.** For each delivery, retain the build ID, scene, evidence links, measured cost, accepted changes, open defects and fallback. Mark it keep, revise or defer.

Evidence base · The original visual study used staged Chromium views of revision ccb0dc8. Later screenshots show local work on feature/game-graphics-look-uplift. The external brand book was unavailable. Colour and interface references come from the game files. Study links target the original revision.

**Study sources**

[docs/mobile-testing.md](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/docs/mobile-testing.md) · [docs/graphics.md](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/docs/graphics.md) · [test/graphics.test.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/test/graphics.test.ts) · [test/eyecandy.test.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/test/eyecandy.test.ts) · [test/stage3Graphics.test.ts](https://github.com/ChefControl/floe-market/blob/ccb0dc8dedaea67fa635e5dfea381af7f5ef1967/test/stage3Graphics.test.ts)

## First review worksheet

Copy this section into the change description. Start with two builds of the same branch, one before and one after the proposed visibility change. Use the isolated demo command in [the first comparison](#one-walk-past-the-conveyor).

Open `http://localhost:5177/` for the upgraded restaurant. The staged save starts in autumn. Record the same stretch of play in both builds and repeat once the season reaches winter. Use `?stage=1` for the market and `?stage3=on&cellar&beaten=4&full&gong` for the later crowd review.

For each pair, attach a clip with the pass and return. Mark where the player first disappears, whether the top item stays visible, which flags change, and whether the cloth fully returns. Review High first. Record Low and Auto checks separately.

| View | Season | Hands | Before | After | Result |
| --- | --- | --- | --- | --- | --- |
| 1280 × 720 | Autumn | Empty | Pending | Pending | Unreviewed |
| 1280 × 720 | Autumn | Full | Pending | Pending | Unreviewed |
| 1280 × 720 | Winter | Empty | Pending | Pending | Unreviewed |
| 1280 × 720 | Winter | Full | Pending | Pending | Unreviewed |
| 1920 × 1080 | Autumn | Empty | Pending | Pending | Unreviewed |
| 1920 × 1080 | Autumn | Full | Pending | Pending | Unreviewed |
| 1920 × 1080 | Winter | Empty | Pending | Pending | Unreviewed |
| 1920 × 1080 | Winter | Full | Pending | Pending | Unreviewed |

- [ ] Record build IDs, device, browser, camera, game progress and customer count.
- [ ] Verify the Low flag strip, background flags and order bubbles stay intact.
- [ ] Report frame times, draw calls, triangles, cold-load bytes and Auto behaviour.
- [ ] Record the desktop GPU and keep software-rendered timings separate.
- [ ] Decide whether to keep, revise or revert the change. Record any remaining obstruction.
