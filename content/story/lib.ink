// Shared vocabulary. Everything the engine can do for a script is declared here.

VAR self = ""        // the map object the current event is about
VAR inventory = ()   // what the player carries; the satchel shows it
VAR scene = ""      // the map folder being played; the engine keeps it
VAR objective = ""   // shown at the top of the screen

// Actions, carried out between lines in the order written
EXTERNAL toast(text)
EXTERNAL bark(id, text)          // a few words over someone's head; does not stop play
EXTERNAL play(id, sound)         // heard from where they stand; a file in that entity's folder or content/sounds
EXTERNAL set_state(id, name)     // a state from that entity's entity.json
EXTERNAL show(id)
EXTERNAL hide(id)
EXTERNAL face(id, direction)     // "up" "down" "left" "right" or "player"
EXTERNAL walk_to(id, marker)     // waits for the walk to finish
EXTERNAL wait(seconds)
EXTERNAL finish(title, text)     // the end card
EXTERNAL travel(scene, title, text)  // a card, then on to another map; items and variables come along

// Questions
EXTERNAL state(id)
EXTERNAL count_state(type, name)

// Write take and drop straight before the line that tells of them: the item shows in that line's box.
=== function take(item)
~ inventory += item

=== function drop(item)
~ inventory -= item

=== function has(item)
~ return inventory ? item
