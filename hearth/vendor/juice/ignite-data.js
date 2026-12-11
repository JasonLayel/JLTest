// Ignite's task data, constraints, tools and palette generator, carried over from
// "Ignite: Art Task Assigner" so Elara can draw her commissions from Jace's own list.
(function () {
'use strict';
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const ri = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const rf = (min, max) => Math.random() * (max - min) + min;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TASKS = [
  // Figure & gesture
  { t: '30-second gesture drawings from reference', c: 'Figure', m: 'TD', e: '1234' },
  { t: '2-minute figure poses focused on line of action', c: 'Figure', m: 'TD', e: '123' },
  { t: 'Long-pose figure study with rendered shadows', c: 'Figure', m: 'TD', e: '34' },
  { t: 'Gesture drawing emphasizing weight and balance', c: 'Figure', m: 'TD', e: '123' },
  { t: 'Figure in dynamic action — foreshortening focus', c: 'Figure', m: 'TD', e: '234' },
  { t: 'Contour figure drawing without lifting the pen', c: 'Figure', m: 'TD', e: '12' },
  { t: 'Croquis book — fill a page with quick poses', c: 'Figure', m: 'T', e: '123' },
  { t: 'Reductive figure — carve the form from a toned ground', c: 'Figure', m: 'TD', e: '34' },

  // Portrait & head
  { t: 'Portrait study from a photo — likeness focus', c: 'Portrait', m: 'TD', e: '234' },
  { t: 'Loomis-method head construction from imagination', c: 'Portrait', m: 'TD', e: '23' },
  { t: 'Expressive self-portrait using a mirror', c: 'Portrait', m: 'T', e: '34' },
  { t: 'Quick head sketches at 5 different angles', c: 'Portrait', m: 'TD', e: '12' },
  { t: 'Study of eyes and eyebrows in detail', c: 'Portrait', m: 'TD', e: '23' },
  { t: 'Study of the nose and mouth in three-quarter view', c: 'Portrait', m: 'TD', e: '23' },
  { t: 'Caricature — exaggerate one distinctive feature', c: 'Portrait', m: 'TD', e: '23' },
  { t: 'Skull-then-head overlay to understand structure', c: 'Portrait', m: 'TD', e: '34' },

  // Hands, feet, details
  { t: 'A page of hands in different gestures', c: 'Anatomy', m: 'TD', e: '123' },
  { t: 'Study your own feet from multiple angles', c: 'Anatomy', m: 'TD', e: '23' },
  { t: 'Ear studies from three viewpoints', c: 'Anatomy', m: 'TD', e: '12' },
  { t: 'Muscle-group study of the arm', c: 'Anatomy', m: 'TD', e: '34' },
  { t: 'Écorché study — draw the figure as if skinless', c: 'Anatomy', m: 'TD', e: '4' },

  // Still life
  { t: 'Single-object still life with dramatic side lighting', c: 'Still Life', m: 'TD', e: '234' },
  { t: 'Three-object still life focusing on overlap and depth', c: 'Still Life', m: 'TD', e: '34' },
  { t: 'Draw a glass of water — refraction and transparency', c: 'Still Life', m: 'TD', e: '34' },
  { t: 'Reflective metal object study (spoon, kettle)', c: 'Still Life', m: 'TD', e: '34' },
  { t: 'Crumpled paper study — value and folds', c: 'Still Life', m: 'TD', e: '23' },
  { t: 'A single piece of fruit, rendered fully', c: 'Still Life', m: 'TD', e: '23' },
  { t: 'Cloth drapery study over a chair', c: 'Still Life', m: 'TD', e: '34' },
  { t: 'Your current cup of coffee/tea, quick sketch', c: 'Still Life', m: 'TD', e: '12' },

  // Landscape & environment
  { t: 'Landscape acrylic painting from reference', c: 'Landscape', m: 'T', e: '34' },
  { t: 'Plein-air style landscape from a window view', c: 'Landscape', m: 'TD', e: '234' },
  { t: 'Digital landscape matte painting — mood focus', c: 'Landscape', m: 'D', e: '34' },
  { t: 'Cloud study — five different sky moods', c: 'Landscape', m: 'TD', e: '23' },
  { t: 'Mountain silhouette study in three values', c: 'Landscape', m: 'TD', e: '12' },
  { t: 'Water reflection study — lake or river', c: 'Landscape', m: 'TD', e: '34' },
  { t: 'Tree study — capture the gesture of the branches', c: 'Landscape', m: 'TD', e: '23' },
  { t: 'Atmospheric perspective study with fading hills', c: 'Landscape', m: 'TD', e: '23' },

  // Botanical / nature
  { t: 'Floral watercolor — a single bloom, wet-on-wet', c: 'Botanical', m: 'T', e: '234' },
  { t: 'Botanical line study of a leaf with veins', c: 'Botanical', m: 'TD', e: '12' },
  { t: 'Detailed flower study with graphite shading', c: 'Botanical', m: 'TD', e: '234' },
  { t: 'A branch with berries in gouache', c: 'Botanical', m: 'T', e: '34' },
  { t: 'Mushroom study — three species', c: 'Botanical', m: 'TD', e: '23' },
  { t: 'Succulent from above — pattern and symmetry', c: 'Botanical', m: 'TD', e: '23' },
  { t: 'Pressed-flower style flat illustration', c: 'Botanical', m: 'TD', e: '23' },

  // Animals
  { t: 'Quick gesture sketches of a cat or dog', c: 'Animals', m: 'TD', e: '12' },
  { t: 'Bird study — capture the beak and eye', c: 'Animals', m: 'TD', e: '23' },
  { t: 'Animal in motion — running or leaping', c: 'Animals', m: 'TD', e: '234' },
  { t: 'Fish or sea creature with pattern focus', c: 'Animals', m: 'TD', e: '23' },
  { t: 'Fur and texture study on a small animal', c: 'Animals', m: 'TD', e: '34' },
  { t: 'Insect close-up study — wings and legs', c: 'Animals', m: 'TD', e: '23' },
  { t: 'Horse gesture — power through the shoulders', c: 'Animals', m: 'TD', e: '34' },

  // Perspective & architecture
  { t: 'One-point perspective interior room', c: 'Perspective', m: 'TD', e: '234' },
  { t: 'Two-point perspective building corner', c: 'Perspective', m: 'TD', e: '234' },
  { t: 'Draw a street scene with converging lines', c: 'Perspective', m: 'TD', e: '34' },
  { t: 'Ellipses and cylinders warm-up page', c: 'Perspective', m: 'TD', e: '12' },
  { t: 'Three-point perspective looking up at a tower', c: 'Perspective', m: 'TD', e: '34' },
  { t: 'A doorway or window with cast shadows', c: 'Perspective', m: 'TD', e: '23' },
  { t: 'Stairs in perspective', c: 'Perspective', m: 'TD', e: '34' },

  // Composition & thumbnails
  { t: 'Six thumbnail compositions of the same idea', c: 'Composition', m: 'TD', e: '12' },
  { t: 'Notan study — reduce a scene to 2 values', c: 'Composition', m: 'TD', e: '12' },
  { t: 'Rule-of-thirds composition from a photo', c: 'Composition', m: 'TD', e: '23' },
  { t: 'Design a composition using the golden spiral', c: 'Composition', m: 'TD', e: '23' },
  { t: 'Frame the same subject three different ways', c: 'Composition', m: 'TD', e: '12' },

  // Value & light
  { t: 'Grayscale value study of a photo', c: 'Value & Light', m: 'TD', e: '23' },
  { t: 'Sphere, cube, cylinder — full value rendering', c: 'Value & Light', m: 'TD', e: '23' },
  { t: 'Chiaroscuro study — single light source in darkness', c: 'Value & Light', m: 'TD', e: '34' },
  { t: 'Five-value scale, then apply it to an object', c: 'Value & Light', m: 'TD', e: '23' },
  { t: 'Backlit subject — capture the rim light', c: 'Value & Light', m: 'TD', e: '34' },
  { t: 'Cross-hatching value study of a simple object', c: 'Value & Light', m: 'T', e: '23' },

  // Color studies
  { t: 'Master color study — copy a painter\'s palette', c: 'Color', m: 'TD', e: '34' },
  { t: 'Paint the same object in warm vs cool light', c: 'Color', m: 'TD', e: '34' },
  { t: 'Limited-palette study using only 3 colors + white', c: 'Color', m: 'TD', e: '234' },
  { t: 'Complementary color still life', c: 'Color', m: 'TD', e: '34' },
  { t: 'Sunset gradient study — capture the color shifts', c: 'Color', m: 'TD', e: '23' },
  { t: 'Monochrome painting in a single hue', c: 'Color', m: 'TD', e: '23' },
  { t: 'Color-temperature swatch chart from your paints', c: 'Color', m: 'T', e: '12' },

  // Character & concept
  { t: 'Design a character from a one-word prompt', c: 'Character', m: 'TD', e: '34' },
  { t: 'Silhouette-first character exploration (5 shapes)', c: 'Character', m: 'TD', e: '23' },
  { t: 'Expression sheet — one face, six emotions', c: 'Character', m: 'TD', e: '23' },
  { t: 'Costume design variations for one character', c: 'Character', m: 'TD', e: '34' },
  { t: 'Turnaround — front, side, back of a simple character', c: 'Character', m: 'TD', e: '4' },
  { t: 'Redesign a fairy-tale character in a new genre', c: 'Character', m: 'TD', e: '34' },

  // Environment / concept
  { t: 'Environment thumbnail — establish a mood', c: 'Concept', m: 'TD', e: '23' },
  { t: 'Speed-paint an environment in under 30 minutes', c: 'Concept', m: 'D', e: '23' },
  { t: 'Design a prop with a story behind it', c: 'Concept', m: 'TD', e: '234' },
  { t: 'Interior of an imagined home', c: 'Concept', m: 'TD', e: '34' },
  { t: 'Photobash-free concept sketch of a vehicle', c: 'Concept', m: 'TD', e: '34' },
  { t: 'Design a small creature and its habitat', c: 'Concept', m: 'TD', e: '34' },

  // Abstract & expressive
  { t: 'Abstract composition from your current emotion', c: 'Abstract', m: 'TD', e: '123' },
  { t: 'Mark-making page — 10 different textures', c: 'Abstract', m: 'T', e: '12' },
  { t: 'Blind contour drawing of anything nearby', c: 'Abstract', m: 'T', e: '1' },
  { t: 'Continuous-line drawing of a whole scene', c: 'Abstract', m: 'TD', e: '12' },
  { t: 'Music-driven abstract — paint what you hear', c: 'Abstract', m: 'TD', e: '234' },
  { t: 'Ink blot, then find and render an image in it', c: 'Abstract', m: 'T', e: '12' },
  { t: 'Non-dominant-hand expressive drawing', c: 'Abstract', m: 'TD', e: '12' },

  // Pattern & design
  { t: 'Design a seamless repeating pattern', c: 'Pattern', m: 'TD', e: '34' },
  { t: 'Mandala from the center out', c: 'Pattern', m: 'TD', e: '234' },
  { t: 'Fill a page with a single doodle motif', c: 'Pattern', m: 'T', e: '12' },
  { t: 'Geometric tessellation study', c: 'Pattern', m: 'TD', e: '23' },
  { t: 'Zentangle-style meditative pattern', c: 'Pattern', m: 'T', e: '12' },

  // Lettering
  { t: 'Hand-letter a single word in a new style', c: 'Lettering', m: 'TD', e: '23' },
  { t: 'Draw the alphabet in a consistent type style', c: 'Lettering', m: 'TD', e: '34' },
  { t: 'Ornamental drop-cap illuminated letter', c: 'Lettering', m: 'TD', e: '34' },

  // Master studies
  { t: 'Master study — copy a small section of a classic painting', c: 'Master Study', m: 'TD', e: '34' },
  { t: 'Line study of an old-master drawing', c: 'Master Study', m: 'TD', e: '23' },
  { t: 'Study how a favorite artist handles edges', c: 'Master Study', m: 'TD', e: '234' },
  { t: 'Recreate a film-still frame for lighting practice', c: 'Master Study', m: 'D', e: '34' },

  // Imagination / ideation
  { t: 'Draw from imagination — no reference allowed', c: 'Imagination', m: 'TD', e: '234' },
  { t: 'Combine two unrelated objects into one design', c: 'Imagination', m: 'TD', e: '23' },
  { t: 'Illustrate a single line from a song', c: 'Imagination', m: 'TD', e: '34' },
  { t: 'Draw a memory from childhood', c: 'Imagination', m: 'TD', e: '234' },
  { t: 'Visualize an abstract noun as a creature', c: 'Imagination', m: 'TD', e: '34' },
  { t: 'One-panel comic that tells a whole story', c: 'Imagination', m: 'TD', e: '234' },

  // Texture
  { t: 'Render four surfaces: metal, glass, wood, fabric', c: 'Texture', m: 'TD', e: '34' },
  { t: 'Study of tree bark up close', c: 'Texture', m: 'TD', e: '23' },
  { t: 'Rock and stone texture study', c: 'Texture', m: 'TD', e: '23' },
  { t: 'Study of a shiny vs matte version of one object', c: 'Texture', m: 'TD', e: '34' },

  // Sequential / comics
  { t: 'Storyboard a 3-shot sequence', c: 'Sequential', m: 'TD', e: '34' },
  { t: 'Two characters in conversation — staging', c: 'Sequential', m: 'TD', e: '34' },
  { t: 'Panel of a character entering a room', c: 'Sequential', m: 'TD', e: '23' },

  // Quick sparks
  { t: 'Draw the first object you see, in one minute', c: 'Warm-Up', m: 'TD', e: '1' },
  { t: 'Fill a small box with 5 tiny thumbnails', c: 'Warm-Up', m: 'TD', e: '1' },
  { t: 'Warm-up circles, lines and ellipses drill', c: 'Warm-Up', m: 'TD', e: '1' },
  { t: 'Draw a simple object from memory, then check it', c: 'Warm-Up', m: 'TD', e: '12' },

  // More figure & portrait
  { t: 'Foreshortened hand reaching toward the viewer', c: 'Anatomy', m: 'TD', e: '34' },
  { t: 'Back and shoulder-blade study of the figure', c: 'Figure', m: 'TD', e: '34' },
  { t: 'Full-figure study in a seated pose', c: 'Figure', m: 'TD', e: '34' },
  { t: 'Two figures interacting — staging and contact', c: 'Figure', m: 'TD', e: '4' },
  { t: 'Aging study — the same face young and old', c: 'Portrait', m: 'TD', e: '34' },
  { t: 'Portrait in dramatic single-source light', c: 'Portrait', m: 'TD', e: '34' },
  { t: 'Study of hair as flowing masses, not strands', c: 'Portrait', m: 'TD', e: '23' },

  // More still life & texture
  { t: 'Backlit bottle — glass and glow', c: 'Still Life', m: 'TD', e: '34' },
  { t: 'A pile of keys — overlapping metal shapes', c: 'Still Life', m: 'TD', e: '23' },
  { t: 'Open book with turning pages', c: 'Still Life', m: 'TD', e: '23' },
  { t: 'A candle flame and its cast light', c: 'Still Life', m: 'TD', e: '23' },
  { t: 'Rendered study of a soap bubble', c: 'Texture', m: 'TD', e: '34' },
  { t: 'Rope, chain and knot texture study', c: 'Texture', m: 'TD', e: '23' },
  { t: 'Study of ice or a melting ice cube', c: 'Texture', m: 'TD', e: '34' },

  // More landscape & environment
  { t: 'Foggy morning scene — lost edges', c: 'Landscape', m: 'TD', e: '34' },
  { t: 'City skyline at dusk, silhouette-first', c: 'Landscape', m: 'TD', e: '23' },
  { t: 'Rocky coastline with crashing waves', c: 'Landscape', m: 'TD', e: '34' },
  { t: 'Desert dunes — soft light and long shadows', c: 'Landscape', m: 'TD', e: '34' },
  { t: 'Rainy street with reflections and neon', c: 'Concept', m: 'D', e: '34' },
  { t: 'A cozy interior lit only by a fireplace', c: 'Concept', m: 'TD', e: '34' },
  { t: 'Underwater scene — light shafts and haze', c: 'Concept', m: 'TD', e: '34' },
  { t: 'Alien planet vista from imagination', c: 'Concept', m: 'TD', e: '34' },

  // More color & value
  { t: 'Paint a scene using only a triad of primaries', c: 'Color', m: 'TD', e: '34' },
  { t: 'Same subject in golden hour vs blue hour', c: 'Color', m: 'TD', e: '34' },
  { t: 'Gouache color-block study of a photo', c: 'Color', m: 'T', e: '23' },
  { t: 'Bounce-light study — colored light in shadows', c: 'Value & Light', m: 'TD', e: '34' },
  { t: 'Silhouette-and-rim-light study at night', c: 'Value & Light', m: 'TD', e: '23' },

  // More character & concept
  { t: 'Design a villain from a single color', c: 'Character', m: 'TD', e: '34' },
  { t: 'Anthropomorphize an everyday object', c: 'Character', m: 'TD', e: '23' },
  { t: 'Creature mashup of two animals', c: 'Character', m: 'TD', e: '34' },
  { t: 'Design a weapon or tool with a backstory', c: 'Concept', m: 'TD', e: '34' },
  { t: 'Emblem or crest for an invented faction', c: 'Concept', m: 'TD', e: '23' },
  { t: 'Design a hat that tells you who wears it', c: 'Character', m: 'TD', e: '23' },

  // More quick & expressive
  { t: 'Draw five facial expressions from memory', c: 'Warm-Up', m: 'TD', e: '12' },
  { t: 'Scribble, then find a figure inside it', c: 'Abstract', m: 'TD', e: '1' },
  { t: 'One-minute silhouettes of objects around you', c: 'Warm-Up', m: 'TD', e: '1' },
  { t: 'Draw the same cup five times, faster each time', c: 'Warm-Up', m: 'TD', e: '12' },
  { t: 'Value-only thumbnail of the room you\'re in', c: 'Composition', m: 'TD', e: '12' },
  { t: 'Fill a page edge-to-edge with overlapping leaves', c: 'Pattern', m: 'TD', e: '23' },

  // 3D render / blockout studies (pillar)
  { t: 'Greyscale environment blockout — big shapes only, 3 values', c: 'Render', m: 'TD', e: '23' },
  { t: 'Primitive blockout of a character from basic 3D forms', c: 'Render', m: 'TD', e: '23' },
  { t: 'Orthographic blockout (front + side) to model from', c: 'Render', m: 'TD', e: '34' },
  { t: 'Lighting study — one form, three setups (key, fill, rim)', c: 'Render', m: 'TD', e: '23' },
  { t: 'Material render study — the same sphere as clay, metal, glass', c: 'Render', m: 'TD', e: '34' },
  { t: 'Block out a room in one-point perspective, then value it', c: 'Render', m: 'TD', e: '34' },
  { t: 'Hard-surface prop blockout from primitives', c: 'Render', m: 'D', e: '34' },
  { t: 'Grey-box a level layout from a top-down view', c: 'Render', m: 'TD', e: '23' },
  { t: 'Ambient-occlusion pass — shade only the contact shadows', c: 'Render', m: 'TD', e: '2' },
  { t: 'Turnaround blockout of a vehicle in simple volumes', c: 'Render', m: 'TD', e: '4' },
  { t: 'Clay-render portrait — planes of the head, no detail', c: 'Render', m: 'TD', e: '23' },
  { t: 'Camera study — block one scene from three focal lengths', c: 'Render', m: 'TD', e: '3' },

  // Fusion — combine character / environment / render (pillar)
  { t: 'Character + environment: a figure placed in a landscape, block out both', c: 'Fusion', m: 'TD', e: '34' },
  { t: 'Portrait lit by its environment — a face catching a scene’s light', c: 'Fusion', m: 'TD', e: '34' },
  { t: 'Block out a scene, then render one character into its focal point', c: 'Fusion', m: 'TD', e: '4' },
  { t: 'Design a character and the room they live in — both tell one story', c: 'Fusion', m: 'TD', e: '34' },
  { t: 'Greyscale 3D-style blockout of a figure in a landscape', c: 'Fusion', m: 'TD', e: '34' },
  { t: 'Environment concept with a figure for scale and mood', c: 'Fusion', m: 'TD', e: '34' },
  { t: 'Character silhouette read against a blocked-out environment', c: 'Fusion', m: 'TD', e: '23' },
  { t: 'Costume material render — one figure’s cloth, metal and skin', c: 'Fusion', m: 'TD', e: '34' },
  { t: 'Block out a landscape, then place a creature that belongs there', c: 'Fusion', m: 'TD', e: '34' },
  { t: 'Portrait of a place — make a landscape feel like a character', c: 'Fusion', m: 'TD', e: '34' },
  { t: 'Three-in-one: block out a scene, add a figure, render the light', c: 'Fusion', m: 'TD', e: '4' },
  { t: 'Thumbnail three shots of a character moving through an environment', c: 'Fusion', m: 'TD', e: '23' },

  // ── Curated prompts (yours) ──
  { t: 'D.va bust portrait', c: 'Portrait', m: 'TD', e: '234' },
  { t: 'Momo bust portrait', c: 'Portrait', m: 'TD', e: '234' },
  { t: 'Frieren landscape', c: 'Landscape', m: 'TD', e: '34' },
  { t: 'Pokemon portrait', c: 'Portrait', m: 'TD', e: '23' },
  { t: 'Mythical creature portrait', c: 'Character', m: 'TD', e: '34' },
  { t: 'Anime influencer bust selfie', c: 'Portrait', m: 'TD', e: '23' },
  { t: 'Blender to paint landscape — architectural', c: 'Fusion', m: 'D', e: '4' },
  { t: 'Cyberpunk girl in space loft — Midjourney sketchover', c: 'Fusion', m: 'D', e: '34' },
  { t: 'Random Henri Prestes landscape — Midjourney paintover', c: 'Landscape', m: 'D', e: '34' },
  { t: 'Chibi character fanart', c: 'Character', m: 'TD', e: '23' },
  { t: 'Ghost of Yhotei landscape — painterly and loose, value and color', c: 'Landscape', m: 'TD', e: '34' },
  { t: 'Watercolor ink and wash — flower with bokeh (DOF) background', c: 'Botanical', m: 'T', e: '34' },
  { t: 'solringen (twitter) paintover — digital', c: 'Character', m: 'D', e: '34' },
  { t: 'Grady Frederick ArtStation tutorial — environment painting', c: 'Concept', m: 'D', e: '34' },
  { t: 'Marc Brunet “Why your paintings look FLAT!” follow-along — digital', c: 'Value & Light', m: 'D', e: '34' },
  { t: 'Portrait sketch from the r/drawme subreddit', c: 'Portrait', m: 'TD', e: '23' },

  // ── More in the same veins ──
  // named-character busts / portraits
  { t: '2B (NieR) bust portrait', c: 'Portrait', m: 'TD', e: '234' },
  { t: 'Makima bust portrait', c: 'Portrait', m: 'TD', e: '234' },
  { t: 'Jinx (Arcane) portrait', c: 'Portrait', m: 'TD', e: '234' },
  { t: 'Genshin Impact character portrait', c: 'Portrait', m: 'TD', e: '234' },
  { t: 'Studio Ghibli character portrait', c: 'Portrait', m: 'TD', e: '23' },
  { t: 'Original character (OC) bust portrait', c: 'Character', m: 'TD', e: '34' },
  { t: 'Favorite villain — bust portrait', c: 'Portrait', m: 'TD', e: '34' },
  { t: 'Chibi version of a game boss', c: 'Character', m: 'TD', e: '23' },
  // franchise / game landscapes
  { t: 'Elden Ring vista — painterly landscape', c: 'Landscape', m: 'TD', e: '34' },
  { t: 'Zelda: Breath of the Wild landscape', c: 'Landscape', m: 'TD', e: '34' },
  { t: 'Studio Ghibli countryside landscape', c: 'Landscape', m: 'TD', e: '34' },
  { t: 'Cyberpunk 2077 rainy street', c: 'Concept', m: 'D', e: '34' },
  { t: 'Sci-fi space-station interior', c: 'Concept', m: 'D', e: '34' },
  // AI sketchover / paintover workflows
  { t: 'Midjourney paintover — mecha in a rainy alley', c: 'Fusion', m: 'D', e: '34' },
  { t: 'Nijijourney anime character — paintover', c: 'Character', m: 'D', e: '34' },
  { t: 'AI sketchover — creature concept, then redraw it clean', c: 'Character', m: 'D', e: '34' },
  { t: 'Midjourney environment paintover — alien jungle', c: 'Landscape', m: 'D', e: '34' },
  // artist studies / paintovers
  { t: 'Ilya Kuvshinov–style portrait study', c: 'Portrait', m: 'D', e: '34' },
  { t: 'RossDraws-style character', c: 'Character', m: 'D', e: '34' },
  { t: 'WLOP-style rendered portrait', c: 'Portrait', m: 'D', e: '4' },
  { t: 'Craig Mullins atmospheric environment study', c: 'Concept', m: 'D', e: '34' },
  { t: 'Sparth-style minimal environment', c: 'Concept', m: 'D', e: '34' },
  // tutorial follow-alongs
  { t: 'Proko figure / anatomy follow-along', c: 'Anatomy', m: 'TD', e: '34' },
  { t: 'Marco Bucci light & color follow-along', c: 'Value & Light', m: 'D', e: '34' },
  { t: 'Sinix painting tutorial follow-along', c: 'Portrait', m: 'D', e: '34' },
  { t: 'Ctrl+Paint fundamentals lesson', c: 'Value & Light', m: 'D', e: '23' },
  { t: 'Drawabox lesson (r/ArtFundamentals)', c: 'Perspective', m: 'TD', e: '23' },
  { t: 'FZD-style design tutorial follow-along', c: 'Concept', m: 'D', e: '4' },
  // community / subreddit prompts
  { t: 'r/redditgetsdrawn portrait', c: 'Portrait', m: 'TD', e: '23' },
  { t: 'r/SketchDaily prompt of the day', c: 'Imagination', m: 'TD', e: '23' },
  // media / technique specifics
  { t: 'Ink and wash cityscape with a bokeh background', c: 'Concept', m: 'T', e: '34' },
  { t: 'Gouache landscape master study', c: 'Landscape', m: 'T', e: '34' },
  // 3D → paint workflows
  { t: 'Blender blockout → paintover of an interior', c: 'Fusion', m: 'D', e: '4' },
  { t: 'Kitbash a 3D scene, then paint over it', c: 'Fusion', m: 'D', e: '4' },
  { t: 'Greybox an environment in Blender, then value it', c: 'Render', m: 'TD', e: '34' },
];

/* ---------- Inspiration word bank ---------- */
const WORDS = [
  'Solitude', 'Momentum', 'Fragile', 'Radiant', 'Decay', 'Bloom', 'Tension', 'Serene',
  'Fracture', 'Warmth', 'Hollow', 'Weightless', 'Ancient', 'Electric', 'Tender', 'Wild',
  'Silence', 'Threshold', 'Drift', 'Ember', 'Frost', 'Longing', 'Velocity', 'Mirror',
  'Shadow', 'Nostalgia', 'Bitter', 'Luminous', 'Ripple', 'Storm', 'Whisper', 'Fury',
  'Gentle', 'Rust', 'Bloomed', 'Vast', 'Intimate', 'Chaos', 'Balance', 'Metamorphosis',
  'Ephemeral', 'Gravity', 'Delicate', 'Bold', 'Overgrown', 'Machine', 'Organic', 'Sacred',
  'Feral', 'Melancholy', 'Euphoria', 'Grit', 'Silk', 'Thunder', 'Dawn', 'Dusk', 'Neon',
  'Antique', 'Molten', 'Crystalline', 'Feather', 'Anchor', 'Wander', 'Bristle', 'Glow',
  'Murmur', 'Cascade', 'Shatter', 'Quiet', 'Restless', 'Woven', 'Tangled', 'Suspended',
  'Weathered', 'Bloom', 'Vapor', 'Undertow', 'Flicker', 'Bramble', 'Cinder', 'Halo',
  'Hush', 'Ravel', 'Spire', 'Tide', 'Verdant', 'Wane', 'Yearn', 'Zephyr', 'Bruise',
  'Cobalt', 'Dapple', 'Echo', 'Frenzy', 'Glimmer', 'Haze', 'Ivory', 'Jolt', 'Kindle',
  'Lull', 'Marrow', 'Nectar', 'Opal', 'Petal', 'Quiver', 'Reverie', 'Splinter', 'Thorn',
  'Umbra', 'Vessel', 'Wisp', 'Ashen', 'Brine', 'Crescent', 'Drowsy', 'Feverish', 'Gilded',
  'Hazy', 'Indigo', 'Jagged', 'Lucid', 'Mossy', 'Nimble', 'Pale', 'Rugged', 'Supple',
  'Tremor', 'Unfurl', 'Vivid', 'Wilt', 'Amber', 'Bloom', 'Cavern', 'Distant', 'Embers',
];

/* ---------- Challenge modifiers ---------- */
const CONSTRAINTS = [
  'Use your non-dominant hand',
  'No eraser or undo allowed',
  'One continuous line — never lift the tool',
  'Limit yourself to only 3 values',
  'Work with a hard time limit half of what you\'d normally take',
  'Use only the largest brush/tool you have',
  'No black — mix your darks from color',
  'Draw the negative space, not the object',
  'Start from the darkest shape first',
  'No pencil sketch — commit straight to ink/color',
  'Work upside-down for the first half',
  'Use only straight lines — no curves',
  'Zoom out / hold your paper at arm\'s length the whole time',
  'Only 5 total shapes allowed',
  'Every mark must be a single confident stroke',
  'Work at twice your normal scale',
  'Work at a tiny thumbnail scale',
  'Squint and only paint what you can still see',
  'No outlines — define everything with value alone',
  'Leave 30% of the page intentionally empty',
];

/* ---------- Recommended tools ---------- */
// Physical media (shown when the medium resolves to Traditional).
const TRADITIONAL_TOOLS = [
  'Charcoal', 'Soft pastels', 'Watercolor', 'Watercolor pencils', 'Acrylics',
  'Graphite pencil', 'Colored pencil', 'Alcohol markers', 'Fineliners',
  'Gouache', 'Oil paint', 'Ink & dip pen', 'Brush pen', 'Ballpoint pen',
  'Oil pastels', 'Conté on toned paper',
];
// Digital brushes/tools (shown when the medium resolves to Digital) — echoes the
// physical media where it makes sense, plus a few native-digital options.
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const c = l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return '#' + f(0) + f(8) + f(4);
}

const HUE_NAMES = [
  [16, 'Red'], [45, 'Amber'], [66, 'Gold'], [90, 'Chartreuse'], [150, 'Green'],
  [186, 'Teal'], [210, 'Cyan'], [248, 'Blue'], [280, 'Indigo'], [318, 'Violet'],
  [345, 'Magenta'], [361, 'Red'],
];
function hueName(h) {
  h = ((h % 360) + 360) % 360;
  for (const [max, n] of HUE_NAMES) if (h < max) return n;
  return 'Red';
}
function colorName(h, s, l) {
  if (s < 9) {
    if (l < 14) return 'Near Black';
    if (l < 34) return 'Charcoal';
    if (l < 54) return 'Slate Grey';
    if (l < 74) return 'Ash Grey';
    if (l < 90) return 'Pale Grey';
    return 'White';
  }
  let mod = l < 26 ? 'Deep ' : l < 40 ? 'Dark ' : l > 82 ? 'Pale ' : l > 68 ? 'Light ' : '';
  if (!mod && s < 32) mod = 'Muted ';
  return mod + hueName(h);
}

const PAL_ADJ = ['Dusk', 'Ember', 'Sea', 'Moss', 'Ash', 'Rust', 'Storm', 'Bloom', 'Frost', 'Amber',
  'Velvet', 'Midnight', 'Coral', 'Sage', 'Slate', 'Golden', 'Twilight', 'Copper', 'Ivory', 'Wild'];
const PAL_NOUN = ['Glass', 'Harbor', 'Meadow', 'Ember', 'Veil', 'Grove', 'Tide', 'Bloom', 'Haze', 'Field',
  'Drift', 'Hollow', 'Shore', 'Spark', 'Mist', 'Bramble', 'Dawn', 'Dune', 'Fern', 'Mire'];
const paletteName = () => `${pick(PAL_ADJ)} ${pick(PAL_NOUN)}`;

// Each generator returns an array of {h,s,l}
function genComplex() {
  const base = rf(0, 360), n = ri(4, 5), out = [];
  out.push({ h: base, s: ri(55, 80), l: ri(40, 55) });
  out.push({ h: base + rf(20, 40), s: ri(45, 75), l: ri(55, 70) });
  out.push({ h: base - rf(20, 40), s: ri(45, 70), l: ri(30, 45) });
  out.push({ h: base + 180 + rf(-15, 15), s: ri(45, 70), l: ri(45, 62) }); // accent
  if (n === 5) out.push({ h: base + rf(-30, 30), s: ri(10, 25), l: ri(82, 92) }); // light neutral
  return out;
}
function genAnalogous() {
  const base = rf(0, 360), n = ri(4, 5), out = [];
  for (let i = 0; i < n; i++) {
    out.push({ h: base + (i - (n - 1) / 2) * rf(14, 24), s: ri(40, 72), l: 30 + i * (55 / n) });
  }
  return out;
}
function genMonochrome() {
  const base = rf(0, 360), n = ri(4, 5), out = [];
  const s = ri(38, 66);
  for (let i = 0; i < n; i++) out.push({ h: base, s: s + rf(-8, 8), l: 22 + i * (66 / (n - 1)) });
  return out;
}
function genGreyscale() {
  const base = rf(0, 360), n = 5, out = [];
  for (let i = 0; i < n; i++) out.push({ h: base, s: rf(0, 5), l: 12 + i * (78 / (n - 1)) });
  return out;
}
function genComplementary() {
  const base = rf(0, 360), out = [];
  out.push({ h: base, s: ri(55, 78), l: ri(32, 44) });
  out.push({ h: base, s: ri(40, 60), l: ri(60, 72) });
  out.push({ h: base + 180, s: ri(55, 78), l: ri(45, 58) });
  out.push({ h: base + 180, s: ri(20, 40), l: ri(74, 86) });
  return out;
}
function genSplit() {
  const base = rf(0, 360), out = [];
  out.push({ h: base, s: ri(55, 78), l: ri(40, 52) });
  out.push({ h: base + 150, s: ri(50, 72), l: ri(46, 60) });
  out.push({ h: base + 210, s: ri(50, 72), l: ri(46, 60) });
  out.push({ h: base, s: ri(10, 22), l: ri(84, 92) });
  return out;
}
function genTriadic() {
  const base = rf(0, 360), out = [];
  for (let i = 0; i < 3; i++) out.push({ h: base + i * 120, s: ri(50, 72), l: ri(44, 58) });
  out.push({ h: base, s: ri(8, 18), l: ri(16, 26) }); // dark neutral
  return out;
}
function genWarm() {
  const n = ri(4, 5), out = [];
  for (let i = 0; i < n; i++) out.push({ h: rf(0, 55), s: ri(45, 80), l: 30 + i * (55 / n) });
  return out;
}
function genCool() {
  const n = ri(4, 5), out = [];
  for (let i = 0; i < n; i++) out.push({ h: rf(180, 260), s: ri(40, 72), l: 32 + i * (52 / n) });
  return out;
}
function genEarthen() {
  const n = ri(4, 5), out = [];
  const hues = [28, 40, 20, 90, 15];
  for (let i = 0; i < n; i++) out.push({ h: hues[i] + rf(-6, 6), s: ri(20, 45), l: 26 + i * (52 / n) });
  return out;
}

const PALETTE_TYPES = [
  { label: 'Complex (5)',              gen: genComplex,        w: 3 },
  { label: 'Analogous — single family', gen: genAnalogous,      w: 3 },
  { label: 'Monochrome',               gen: genMonochrome,     w: 2 },
  { label: 'Greyscale / Grisaille',    gen: genGreyscale,      w: 2 },
  { label: 'Complementary',            gen: genComplementary,  w: 2 },
  { label: 'Split-Complementary',      gen: genSplit,          w: 1 },
  { label: 'Triadic',                  gen: genTriadic,        w: 1 },
  { label: 'Warm limited',             gen: genWarm,           w: 1 },
  { label: 'Cool limited',             gen: genCool,           w: 1 },
  { label: 'Earthen / Muted',          gen: genEarthen,        w: 2 },
];
const PALETTE_BAG = PALETTE_TYPES.flatMap((p) => Array(p.w).fill(p));

function generatePalette() {
  const type = pick(PALETTE_BAG);
  const raw = type.gen().map((c) => ({
    h: ((c.h % 360) + 360) % 360,
    s: clamp(c.s, 0, 100),
    l: clamp(c.l, 0, 100),
  }));
  raw.sort((a, b) => a.l - b.l);
  const colors = raw.map((c) => ({ hex: hslToHex(c.h, c.s, c.l), name: colorName(c.h, c.s, c.l) }));
  return { type: type.label, name: paletteName(), colors };
}
const CATEGORY_GROUP = {
  // character / portrait pillar
  Portrait: 'character', Character: 'character', Figure: 'character',
  Anatomy: 'character', Animals: 'character',
  // environment / landscape pillar
  Landscape: 'environment', Concept: 'environment', Perspective: 'environment',
  // 3D render / blockout pillar
  Render: 'render',
  // combinations of the three pillars
  Fusion: 'fusion',
  // everything else falls through to 'longtail'
};
const groupOf = (cat) => CATEGORY_GROUP[cat] || 'longtail';

const EMPHASIS = {
  // ~75% of rolls land on the three pillars + fusion; the rest is the long tail
  pillars:  { character: 26, environment: 26, render: 16, fusion: 10, longtail: 22 },
  // a clear lean, but healthier variety
  balanced: { character: 20, environment: 20, render: 13, fusion: 8, longtail: 39 },
  // more surprise — the long tail shows up much more
  wildcard: { character: 16, environment: 16, render: 10, fusion: 8, longtail: 50 },
};
const DIGITAL_TOOLS = [
  'Hard round brush', 'Textured charcoal brush', 'Soft airbrush',
  'Digital watercolor brush', 'Digital gouache brush', 'Blocky flat brush',
  'Colored-pencil brush', 'Inking / lineart pen', 'Alcohol-marker brush',
  'Smudge / blender', 'Lasso fill + hard brush', 'One big soft speedpaint brush',
  'Pixel brush (1px)', 'Grease pencil / lineart',
];
window.IGNITE = { TASKS, WORDS, CONSTRAINTS, TRADITIONAL_TOOLS, DIGITAL_TOOLS, CATEGORY_GROUP, EMPHASIS, generatePalette };
})();
