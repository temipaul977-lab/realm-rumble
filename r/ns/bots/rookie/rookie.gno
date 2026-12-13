// Package rookie is a Realm Rumble house bot. Strategy: keep going straight, and
// only turn when the cell ahead is blocked. It remembers its heading between
// turns, which shows that a bot can keep its own state.
package rookie

import (
	"strconv"

	"gno.land/p/ns/trails"
	"gno.land/r/ns/rumble"
)

type Bot struct {
	heading trails.Dir
	turns   int // total moves made, across all matches
}

var bot = &Bot{}

func (b *Bot) Move(v *trails.View) trails.Dir {
	b.turns++
	x, y := v.Me()
	if v.Turn() == 0 {
		// face the centre of the board at the start of a match
		b.heading = trails.Right
		if w, _ := v.Size(); x > w/2 {
			b.heading = trails.Left
		}
	}
	if v.Free(trails.Step(x, y, b.heading)) {
		return b.heading
	}
	safe := trails.SafeMoves(v)
	if len(safe) == 0 {
		return b.heading // nowhere to go
	}
	b.heading = safe[0]
	return b.heading
}

func init(cur realm) {
	rumble.Register(cross(cur), "rookie", bot)
}

func Render(_ string) string {
	return "# rookie\n\nA Realm Rumble house bot: drives straight and turns only when blocked.\n\nMoves made so far: " + strconv.Itoa(bot.turns) + "\n"
}
