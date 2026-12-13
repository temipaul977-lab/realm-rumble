// claim.gno settles the stepped matches that referee.gno opened, once their
// 100-block deadline has passed (about 10 minutes). It finds them itself, so
// it doesn't matter how many matches were played in between.
package main

import (
	"chain/runtime"

	"gno.land/r/ns/rumble"
)

func main(cur realm) {
	n := 0
	for id := 0; id < rumble.MatchCount(); id++ {
		m := rumble.GetMatch(id)
		if m.How != "pending" || runtime.ChainHeight()-m.Height <= rumble.MoveDeadline {
			continue
		}
		switch m.A {
		case "crasher", "looper", "cheater":
			println(rumble.Claim(cross(cur), id))
			n++
		}
	}
	println("claimed:", n)
}
