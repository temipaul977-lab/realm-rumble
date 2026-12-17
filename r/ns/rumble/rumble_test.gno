package rumble

import (
	"strings"
	"testing"

	"gno.land/p/ns/trails"
	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
)

var (
	alice = testutils.TestAddress("alice")
	bob   = testutils.TestAddress("bob")
)

// straight keeps its heading: a simple coded bot for tests.
type straight struct{}

func (straight) Move(v *trails.View) trails.Dir { return v.Heading() }

// boom panics on its third move.
type boom struct{}

func (boom) Move(v *trails.View) trails.Dir {
	if v.Turn() >= 2 {
		panic("boom")
	}
	return v.Heading()
}

func TestHouseBotsExist(t *testing.T) {
	uassert.NotNil(t, GetBot("hunter"))
	uassert.NotNil(t, GetBot("turtle"))
	uassert.Equal(t, KindHouse, GetBot("hunter").Kind)
}

func TestCreateBot(cur realm, t *testing.T) {
	testing.SetOriginCaller(alice)
	testing.SetRealm(testing.NewUserRealm(alice))
	CreateBot(cross(cur), "zippy", "aggressive", 7, "left")
	e := GetBot("zippy")
	uassert.Equal(t, KindTuned, e.Kind)
	uassert.Equal(t, alice, e.Owner)
	uassert.Equal(t, "aggressive, risk 7, turns left", e.Settings.String())
	uassert.Equal(t, trails.StartElo, e.Elo)

	uassert.AbortsWithMessage(t, cur, "style must be balanced, aggressive, cautious or hugger", func() {
		CreateBot(cross(cur), "nope1", "sneaky", 5, "none")
	})
	uassert.AbortsWithMessage(t, cur, "risk must be between 0 and 10", func() {
		CreateBot(cross(cur), "nope2", "hugger", 11, "none")
	})
	uassert.AbortsWithMessage(t, cur, "turn must be none, left or right", func() {
		CreateBot(cross(cur), "nope3", "hugger", 1, "up")
	})
	uassert.AbortsWithMessage(t, cur, "a bot name can only use a-z, 0-9 and -", func() {
		CreateBot(cross(cur), "Bad Name", "hugger", 1, "none")
	})
	uassert.AbortsWithMessage(t, cur, "the bot name zippy is already taken", func() {
		CreateBot(cross(cur), "zippy", "hugger", 1, "none")
	})
	CreateBot(cross(cur), "zippy2", "hugger", 1, "none")
	CreateBot(cross(cur), "zippy3", "cautious", 1, "right")
	uassert.AbortsWithMessage(t, cur, "you already have the maximum of 3 no-code bots: tune one of them instead", func() {
		CreateBot(cross(cur), "zippy4", "hugger", 1, "none")
	})
}

func TestTuneBotOwnerOnly(cur realm, t *testing.T) {
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsWithMessage(t, cur, "only the owner of zippy can tune it", func() {
		TuneBot(cross(cur), "zippy", "hugger", 2, "none")
	})
	uassert.AbortsWithMessage(t, cur, "hunter is not a no-code bot you can tune", func() {
		TuneBot(cross(cur), "hunter", "hugger", 2, "none")
	})
	testing.SetOriginCaller(alice)
	testing.SetRealm(testing.NewUserRealm(alice))
	TuneBot(cross(cur), "zippy", "balanced", 3, "right")
	uassert.Equal(t, "balanced, risk 3, turns right", GetBot("zippy").Settings.String())
}

func TestRegisterCodedBot(cur realm, t *testing.T) {
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "must be registered by its realm", func() {
		Register(cross(cur), "fromuser", straight{})
	})
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/bob/straight"))
	Register(cross(cur), "straight", straight{})
	e := GetBot("straight")
	uassert.Equal(t, KindCode, e.Kind)
	uassert.Equal(t, "gno.land/r/bob/straight", e.PkgPath)
	uassert.Equal(t, bob, e.Owner)
	uassert.AbortsContains(t, cur, "this realm already has a bot", func() {
		Register(cross(cur), "straight2", straight{})
	})
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/bob/boom"))
	RegisterTest(cross(cur), "boom", boom{})
	uassert.Equal(t, KindTest, GetBot("boom").Kind)
	uassert.False(t, strings.Contains(Render(""), "rumble:bot/boom"), "test bots stay off the ladder")
	uassert.True(t, strings.Contains(Render("referee"), "rumble:bot/boom"))
	page := Render("bot/boom")
	uassert.True(t, strings.Contains(page, "test bot") && strings.Contains(page, "off the ladder"), page)
	uassert.Equal(t, "2 matches", plural(2, "match"))
}

func TestPlayRecordsMatch(cur realm, t *testing.T) {
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewUserRealm(bob))
	before := MatchCount()
	ha, hb := GetBot("hunter").Elo, GetBot("turtle").Elo
	id := Play(cross(cur), "hunter", "turtle")
	uassert.Equal(t, before, id)
	uassert.Equal(t, before+1, MatchCount())
	m := GetMatch(id)
	uassert.Equal(t, "hunter", m.A)
	uassert.Equal(t, "turtle", m.B)
	uassert.True(t, m.Result != trails.Running)
	uassert.Equal(t, ha, m.EloA[0])
	uassert.Equal(t, hb, m.EloB[0])
	// Elo is zero-sum
	uassert.Equal(t, ha+hb, GetBot("hunter").Elo+GetBot("turtle").Elo)
	// the stored replay reproduces the result
	g := trails.Replay(m.Seed, m.Moves, -1)
	uassert.Equal(t, m.Result, g.Result)
	// a realm in between could see the seed and only play matches it wins
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/eve/picker"))
	uassert.AbortsContains(t, cur, "call Play directly", func() {
		Play(cross(cur), "hunter", "turtle")
	})
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsWithMessage(t, cur, "a bot can't play itself: pick two different bots", func() {
		Play(cross(cur), "hunter", "hunter")
	})
	uassert.AbortsWithMessage(t, cur, "there is no bot called ghost", func() {
		Play(cross(cur), "hunter", "ghost")
	})
}

func TestPackRoundTrip(t *testing.T) {
	m := &Match{ID: 7, A: "a-1", B: "b-2", Seed: 1<<63 + 5, Moves: "ABCY", Result: trails.WinB, How: "timeout",
		EloA: [2]int{1200, 1184}, EloB: [2]int{1200, 1216}, Height: 99, Stepped: true}
	got := unpack(7, pack(m))
	uassert.Equal(t, pack(m), pack(got))
	uassert.Equal(t, m.Seed, got.Seed)
	uassert.True(t, got.Stepped)
}

func TestPanickingBotFailsPlay(cur realm, t *testing.T) {
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewUserRealm(bob))
	n := MatchCount()
	uassert.AbortsContains(t, cur, "boom", func() {
		Play(cross(cur), "boom", "hunter")
	})
	uassert.Equal(t, n, MatchCount())
}

func TestSteppedMatchTimeout(cur realm, t *testing.T) {
	testing.SetOriginCaller(alice)
	testing.SetRealm(testing.NewUserRealm(alice)) // owns neither boom nor hunter
	uassert.AbortsWithMessage(t, cur, "only the owner of one of the two bots can start a stepped match", func() {
		Start(cross(cur), "boom", "hunter")
	})
	// bob owns boom, but a realm he calls must not start a match in his name
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/eve/trap"))
	uassert.AbortsWithMessage(t, cur, "only the owner of one of the two bots can start a stepped match", func() {
		Start(cross(cur), "boom", "hunter")
	})
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewUserRealm(bob))
	id := Start(cross(cur), "boom", "hunter")
	uassert.Equal(t, "in progress", outcome(GetMatch(id)))
	// hunter is a no-code bot, so the arena makes its moves itself: each Step
	// is one of boom's moves and completes a turn. Two full turns, then boom
	// panics on its third move.
	for i := 0; i < 2; i++ {
		Step(cross(cur), id)
	}
	uassert.AbortsContains(t, cur, "boom", func() {
		Step(cross(cur), id)
	})
	uassert.AbortsContains(t, cur, "still has", func() {
		Claim(cross(cur), id)
	})
	testing.SkipHeights(MoveDeadline + 1)
	res := Claim(cross(cur), id)
	uassert.Equal(t, "hunter wins (boom timed out)", res)
	m := GetMatch(id)
	uassert.Equal(t, "timeout", m.How)
	uassert.Equal(t, 2, len(m.Moves))
	uassert.Equal(t, 1, GetBot("boom").Losses)
	uassert.True(t, strings.Contains(Render("referee"), "boom timed out"))
}

// A bot that can't fail must never lose on time just because nobody stepped
// its match: otherwise anyone could beat the leader by starting a stepped
// match and waiting.
func TestNoTimeoutForNoCodeBots(cur realm, t *testing.T) {
	eve := testutils.TestAddress("eve")
	testing.SetOriginCaller(eve)
	testing.SetRealm(testing.NewUserRealm(eve))
	CreateBot(cross(cur), "evebot", "balanced", 5, "none")
	uassert.AbortsContains(t, cur, "Two no-code bots can't", func() {
		Start(cross(cur), "turtle", "evebot")
	})
	// against a coded bot, the no-code side is never the one waiting
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewUserRealm(bob))
	id := Start(cross(cur), "turtle", "straight")
	who, _ := waiting(GetMatch(id))
	uassert.Equal(t, "straight", who)
	testing.SkipHeights(MoveDeadline + 1)
	uassert.Equal(t, "turtle wins (straight timed out)", Claim(cross(cur), id))
}

func TestCopyBotAndAncestorCredit(cur realm, t *testing.T) {
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "is a coded bot", func() {
		CopyBot(cross(cur), "copycat", "straight")
	})
	uassert.AbortsContains(t, cur, "is a coded bot", func() {
		CopyBot(cross(cur), "copycat", "boom") // a test bot is coded too
	})
	CopyBot(cross(cur), "kitten", "turtle")
	k := GetBot("kitten")
	uassert.Equal(t, "turtle", k.Parent)
	uassert.False(t, k.Declared)
	uassert.Equal(t, GetBot("turtle").Settings.String(), k.Settings.String())
	// give the copy a win and check the parent's credit
	parentPoints := GetBot("turtle").Points
	for i := 0; i < 6 && GetBot("kitten").Wins == 0; i++ {
		Play(cross(cur), "kitten", "straight")
	}
	uassert.True(t, GetBot("kitten").Wins > 0, "kitten should beat a bot that only goes straight")
	uassert.True(t, GetBot("turtle").Points > parentPoints)
	uassert.True(t, GetBot("turtle").Badges&BadgeAncestor != 0)
	uassert.True(t, strings.Contains(Render("bot/turtle"), "parent of [kitten]"))
}

func TestRegisterOwnerFromAddressNamespace(cur realm, t *testing.T) {
	// a bot under r/<alice's address>/ belongs to alice, whoever signed the
	// transaction that registered it
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/" + alice.String() + "/mine"))
	Register(cross(cur), "mine", straight{})
	uassert.Equal(t, alice, GetBot("mine").Owner)
}

func TestRegisterCopyDeclared(cur realm, t *testing.T) {
	testing.SetOriginCaller(alice)
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/alice/fork"))
	RegisterCopy(cross(cur), "fork", straight{}, "straight")
	uassert.True(t, GetBot("fork").Declared)
	uassert.True(t, strings.Contains(Render("bot/fork"), "declared by its author"))
}

func TestPagesRender(t *testing.T) {
	home := Render("")
	for _, want := range []string{"# Realm Rumble", "## Ladder", "Build a bot without code", "hunter"} {
		uassert.True(t, strings.Contains(home, want), "home page lacks "+want)
	}
	uassert.True(t, strings.Contains(Render("build"), "Create hugger bot"))
	uassert.True(t, strings.Contains(Render("code"), "func (Bot) Move"))
	uassert.True(t, strings.Contains(Render("match/0"), "on a loop"))
	uassert.True(t, strings.Contains(Render("match/0"), "data:image/svg+xml;base64,"))
	uassert.True(t, strings.Contains(Render("match/0?t=1"), "Turn 1 of"))
	uassert.True(t, strings.Contains(Render("match/9999"), "Not found"))
	uassert.True(t, strings.Contains(Render("bot/ghost"), "Not found"))
	n := MatchCount()
	uassert.True(t, strings.Contains(Render("preview/hunter/turtle"), "free practice run"))
	uassert.Equal(t, n, MatchCount(), "a preview must not save anything")
}

func TestTitles(t *testing.T) {
	uassert.Equal(t, "Spark", Title(1100))
	uassert.Equal(t, "Runner", Title(1200))
	uassert.Equal(t, "Racer", Title(1300))
	uassert.Equal(t, "Ace", Title(1400))
	uassert.Equal(t, "Legend", Title(1500))
}

// Other apps read who plays through BotsOf and HasPlayed.
func TestOwnerGetters(cur realm, t *testing.T) {
	carol := testutils.TestAddress("carol")
	uassert.Equal(t, 0, len(BotsOf(carol)))
	uassert.False(t, HasPlayed(carol))

	testing.SetOriginCaller(carol)
	testing.SetRealm(testing.NewUserRealm(carol))
	CreateBot(cross(cur), "carol-b", "cautious", 3, "none")
	CreateBot(cross(cur), "carol-a", "balanced", 5, "left")
	names := BotsOf(carol)
	uassert.Equal(t, 2, len(names))
	uassert.Equal(t, "carol-a", names[0])
	uassert.Equal(t, "carol-b", names[1])
	// a bot that hasn't played yet doesn't count as playing
	uassert.False(t, HasPlayed(carol))

	Play(cross(cur), "carol-a", "turtle")
	uassert.True(t, HasPlayed(carol))
	// house bots belong to the arena, not to whoever plays them
	uassert.Equal(t, 0, len(BotsOf(testutils.TestAddress("dave"))))
}

// The pages offer gnoweb forms, so a match or a bot can be made from the page.
func TestPageForms(t *testing.T) {
	home := Render("")
	uassert.True(t, strings.Contains(home, "\n<gno-form exec=\"Play\">\n"), "home page lacks the Play form")
	uassert.True(t, strings.Contains(home, "<gno-input name=\"a\" value=\""))
	build := Render("build")
	uassert.True(t, strings.Contains(build, "\n<gno-form exec=\"CreateBot\">\n"), "build page lacks the CreateBot form")
	for _, st := range trails.Styles {
		uassert.True(t, strings.Contains(build, "<gno-select name=\"style\" value=\""+st+"\""), "build form lacks style "+st)
	}
	uassert.True(t, strings.Contains(build, "<gno-input name=\"risk\" type=\"number\""))
	uassert.True(t, strings.Contains(build, "<gno-select name=\"turn\" value=\"right\" />"))
	uassert.True(t, strings.Contains(Render("bot/hunter"), "<gno-input name=\"a\" value=\"hunter\""))
	// every form is closed
	for _, page := range []string{home, build, Render("bot/turtle")} {
		uassert.Equal(t, strings.Count(page, "<gno-form "), strings.Count(page, "</gno-form>"))
	}
}
