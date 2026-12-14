package trails

import (
	"strings"
	"testing"
)

func TestStartIsSymmetric(t *testing.T) {
	for seed := uint64(0); seed < 50; seed++ {
		g := NewGame(seed)
		for y := 0; y < Height; y++ {
			for x := 0; x < Width; x++ {
				a, b := g.At(x, y), g.At(Width-1-x, Height-1-y)
				if a == 1 && b != 2 || a == 2 && b != 1 || a == 3 && b != 3 || a == 0 && b != 0 {
					t.Fatalf("seed %d: not symmetric at %d,%d", seed, x, y)
				}
			}
		}
	}
}

func TestCrashIntoEdge(t *testing.T) {
	g := NewGame(1)
	// A starts at x=1: two moves left leave the board
	g.Apply(Left, Right)
	if g.Over() {
		t.Fatalf("over too early: %d", g.Result)
	}
	g.Apply(Left, Up)
	if g.Result != WinB {
		t.Fatalf("want WinB, got %d", g.Result)
	}
}

func TestBothCrashIsDraw(t *testing.T) {
	g := NewGame(1)
	g.Apply(Left, Right) // A to x=0, B to x=10
	g.Apply(Left, Right) // both off the board
	if g.Result != Draw {
		t.Fatalf("want Draw, got %d", g.Result)
	}
}

func TestReverseIsCrash(t *testing.T) {
	g := NewGame(2)
	g.Apply(Up, Down)
	g.Apply(Down, Down) // A reverses into its own trail
	if g.Result != WinB {
		t.Fatalf("want WinB, got %d", g.Result)
	}
}

func TestHeadOnSameCell(t *testing.T) {
	g := &Game{}
	g.Pos[0] = [2]int{4, 5}
	g.Pos[1] = [2]int{6, 5}
	g.set(4, 5, 1)
	g.set(6, 5, 2)
	g.Apply(Right, Left)
	if g.Result != Draw {
		t.Fatalf("want Draw, got %d", g.Result)
	}
}

func TestInvalidMoveCrashes(t *testing.T) {
	g := NewGame(3)
	g.Apply(Dir(9), Up)
	if g.Result != WinB {
		t.Fatalf("want WinB, got %d", g.Result)
	}
}

func TestTurnLimitDraw(t *testing.T) {
	g := &Game{}
	g.Pos[0] = [2]int{0, 0}
	g.Pos[1] = [2]int{0, 10}
	g.set(0, 0, 1)
	g.set(0, 10, 2)
	g.Turn = MaxTurns - 1
	g.Apply(Right, Right)
	if g.Result != Draw {
		t.Fatalf("want Draw at turn limit, got %d", g.Result)
	}
}

func TestViewIsRelative(t *testing.T) {
	g := NewGame(4)
	ax, ay := g.Pos[0][0], g.Pos[0][1]
	va, vb := g.ViewFor(0), g.ViewFor(1)
	if va.At(ax, ay) != Mine || vb.At(ax, ay) != Theirs {
		t.Fatal("view not relative")
	}
	if va.At(-1, 0) != Wall {
		t.Fatal("outside should be wall")
	}
	bx, by := vb.Me()
	if bx != g.Pos[1][0] || by != g.Pos[1][1] {
		t.Fatal("Me wrong for B")
	}
}

func TestReachableAndSafeMoves(t *testing.T) {
	g := &Game{}
	g.Pos[0] = [2]int{0, 0}
	g.Pos[1] = [2]int{10, 10}
	g.set(0, 0, 1)
	g.set(10, 10, 2)
	v := g.ViewFor(0)
	gr := v.Grid()
	if n := Reachable(&gr, 0, 0, 0); n != Width*Height-2 {
		t.Fatalf("reachable %d", n)
	}
	if gr[0] != Mine || gr[Width*Height-1] != Theirs || !gr.Free(1, 0) || gr.Free(-1, 0) {
		t.Fatal("grid wrong")
	}
	if n := Reachable(&gr, 0, 0, 10); n != 10 {
		t.Fatalf("capped reachable %d", n)
	}
	if m := SafeMoves(v); len(m) != 2 {
		t.Fatalf("safe moves %d", len(m))
	}
}

func TestReplayMatchesLiveGame(t *testing.T) {
	g := NewGame(7)
	rep := ""
	moves := [][2]Dir{{Up, Down}, {Right, Left}, {Right, Left}, {Down, Up}}
	for _, m := range moves {
		g.Apply(m[0], m[1])
		rep = EncodeMoves(rep, m[0], m[1])
	}
	r := Replay(7, rep, -1)
	if r.Cells != g.Cells || r.Turn != g.Turn || r.Result != g.Result {
		t.Fatal("replay differs")
	}
	if Replay(7, rep, 2).Turn != 2 {
		t.Fatal("partial replay")
	}
	if len(rep) != len(moves) {
		t.Fatalf("one letter per turn, got %d", len(rep))
	}
	a, b := DecodeTurn(EncodeMoves("", Dir(9), Left)[0])
	if a != NoMove || b != Left {
		t.Fatal("bad move should encode as NoMove")
	}
}

func TestElo(t *testing.T) {
	a, b := Elo(1200, 1200, 2)
	if a != 1216 || b != 1184 {
		t.Fatalf("even win: %d %d", a, b)
	}
	a, b = Elo(1200, 1200, 1)
	if a != 1200 || b != 1200 {
		t.Fatalf("even draw: %d %d", a, b)
	}
	a, b = Elo(1400, 1200, 0) // upset
	if a != 1376 || b != 1224 {
		t.Fatalf("upset should move a lot: %d %d", a, b)
	}
}

func TestBoardRenders(t *testing.T) {
	g := NewGame(5)
	s := Board(g)
	if len(s) == 0 {
		t.Fatal("empty board")
	}
}

func TestHeadingTracksLastMove(t *testing.T) {
	g := NewGame(1)
	if g.ViewFor(0).Heading() != Right || g.ViewFor(1).Heading() != Left {
		t.Fatal("start headings")
	}
	g.Apply(Up, Down)
	if g.ViewFor(0).Heading() != Up || g.ViewFor(1).Heading() != Down {
		t.Fatal("headings after a move")
	}
}

func TestSettingsValidate(t *testing.T) {
	if (Settings{Style: Aggressive, Risk: 5, Turn: TurnLeft}).Validate() != "" {
		t.Fatal("valid settings refused")
	}
	if (Settings{Risk: 11}).Validate() == "" || (Settings{Style: 7}).Validate() == "" || (Settings{Turn: 3}).Validate() == "" {
		t.Fatal("invalid settings accepted")
	}
	if st, ok := ParseStyle("hugger"); !ok || st != Hugger {
		t.Fatal("parse style")
	}
	if _, ok := ParseStyle("nope"); ok {
		t.Fatal("parse bad style")
	}
}

// Every style must finish games against every other without ever choosing
// an unsafe move while a safe one exists.
func TestTunedPlaysSafely(t *testing.T) {
	for seed := uint64(1); seed <= 6; seed++ {
		for sa := Balanced; sa <= Hugger; sa++ {
			a := Tuned{Settings{Style: sa, Risk: 3, Turn: TurnLeft}}
			b := Tuned{Settings{Style: Hugger - sa, Risk: 8, Turn: TurnRight}}
			g := NewGame(seed)
			for !g.Over() {
				va, vb := g.ViewFor(0), g.ViewFor(1)
				da, db := a.Move(va), b.Move(vb)
				if len(SafeMoves(va)) > 0 && !va.Free(Step(g.Pos[0][0], g.Pos[0][1], da)) {
					t.Fatalf("seed %d: A chose an unsafe move with safe ones left", seed)
				}
				if len(SafeMoves(vb)) > 0 && !vb.Free(Step(g.Pos[1][0], g.Pos[1][1], db)) {
					t.Fatalf("seed %d: B chose an unsafe move with safe ones left", seed)
				}
				g.Apply(da, db)
			}
		}
	}
}

func TestTunedBadSettingsStillMoves(t *testing.T) {
	g := NewGame(2)
	d := Tuned{Settings{Style: 99, Risk: -4}}.Move(g.ViewFor(0))
	if d < Up || d > Left {
		t.Fatal("invalid move from bad settings")
	}
}

func TestSVG(t *testing.T) {
	// a game where A runs straight into the right edge
	moves := ""
	for i := 0; i < 12; i++ {
		moves = EncodeMoves(moves, Right, Up)
	}
	still := SVG(7, moves, 3, false, "a", "b")
	if !strings.HasPrefix(still, "<svg") || !strings.HasSuffix(still, "</svg>") {
		t.Fatal("not an svg")
	}
	if strings.Contains(still, "<animate") {
		t.Error("a still picture must not animate")
	}
	anim := SVG(7, moves, -1, true, "a", "b")
	if !strings.Contains(anim, "<animate") || !strings.Contains(anim, "<polygon") {
		t.Error("the replay should animate and show a crash")
	}
	if !strings.HasPrefix(SVGDataURI(anim), "data:image/svg+xml;base64,") {
		t.Error("bad data uri")
	}
}
