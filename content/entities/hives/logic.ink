VAR honey_taken = false

=== hives ===
= on_near
{ not honey_taken:
    ~ bark(self, "Bzzzzzz")
}
-> DONE

= on_interact
{
- honey_taken: -> hives_say.enough
- has(Moss): -> hives_say.smoke
- else: -> hives_say.stung
}
