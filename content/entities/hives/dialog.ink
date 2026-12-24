=== hives_say ===
= stung
{You reach out. The hives make a remark about it.|They remember you.}
~ play(self, "sting")
Three stings and a short run. {hob_asked:Hob said something about smoke.|There must be a trick to this.}
-> DONE

= smoke
You light the lantern, for the first time in days, and lay the damp moss on the flame. It makes a poor light and an excellent fog.
~ play(self, "smoke")
~ drop(Moss)
~ wait(1)
The hum drops to a murmur. You take one comb, and say thank you, since nobody is there to hear it.
~ honey_taken = true
~ take(Honey)
~ objective = "Take the honey to Hob"
-> DONE

= enough
One was the price. The rest is theirs.
-> DONE
