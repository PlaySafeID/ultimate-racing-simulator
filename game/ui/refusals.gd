## What to say for each of the nine reasons `POST /play` can give.
##
## Copy only. The decision was the backend's, and there is no logic here that could
## disagree with the gate.
##
## A refusal never steers the player somewhere else. Where a check on PlaySafe ID
## failed, whether on standing or on age band, the modal explains it and offers Close.
## It does not suggest another lobby: that reads as a consolation prize, and a player
## who chose the ranked door wanted the ranked door. The other doors are still on the
## menu, where they were before.
##
## So an action button appears only where it does something about this refusal: sign in,
## repair a verification in the portal, or try the same lobby again.
class_name Refusals
extends RefCounted

const TABLE := {
	"NONE": {
		"head": "PlaySafe ID required",
		"act": "Continue with PlaySafe ID",
		"go": "signin",
		"body": [
			"PlaySafe ID ensures everyone in this lobby has verified who they are and are in good standing.",
		],
	},
	"UNVERIFIED": {
		"head": "Verification is in progress",
		"act": "Open PlaySafe ID",
		"go": "portal",
		"body": [
			"Hang tight, this usually takes up to 2 minutes.",
		],
	},
	"TEMP": {
		"head": "Temporary Ban",
		"go": "close",
		"body": [
			"Your PlaySafe ID has a temporary ban.",
			"Open the PlaySafe ID User Portal and follow the steps to see details.",
		],
	},
	"PERM": {
		"head": "Permanent Ban",
		"go": "close",
		"body": [
			"Your PlaySafe ID has a permanent ban.",
			"Open the PlaySafe ID User Portal and follow the steps to see details.",
		],
	},
	"LOCKED": {
		"head": "Security Lock",
		"go": "close",
		"body": [
			"Your PlaySafe ID has been locked to ensure your account is safe.",
			"Open the PlaySafe ID User Portal and follow the steps to unlock your account.",
		],
	},
	"REAUTH": {
		"head": "Re-verification needed",
		"act": "Open PlaySafe ID",
		"go": "portal",
		"body": [
			"Your PlaySafe ID has been automatically locked to ensure your account is still owned by you.",
			"Open the PlaySafe ID User Portal and follow the steps to re-auth and unlock your account.",
		],
	},
	"WRONG_BAND": {
		"head": "Under 18s only",
		"go": "close",
		"body": [
			"This lobby is reserved for PlaySafe ID verified users who are under 18.",
		],
	},
	"FULL": {
		"head": "Lobby full",
		"act": "Try again",
		"go": "retry",
		"body": [
			"Every slot in this lobby is taken.",
			"Slots free up as players leave.",
		],
	},
	# Not a judgement on the player: PlaySafe ID could not be read, so a protected lobby
	# refuses rather than guessing. Retrying the same lobby is a real action, so this one
	# keeps a button.
	"UNAVAILABLE": {
		"head": "Cannot check right now",
		"act": "Try again",
		"go": "retry",
		"body": [
			"The game could not check your PlaySafe ID status.",
			"Please try again shortly.",
		],
	},
}

## The operator needs to fix these checks. Signing in or retrying cannot help.
const CHECK_ISSUES := {
	"PS_14038": {
		"head": "API key version mismatch",
		"go": "close",
		"body": [
			"The game's PlaySafe ID key is for a different API version.",
		],
	},
	"API_CONFIGURATION": {
		"head": "Game setup error",
		"go": "close",
		"body": [
			"The game could not check your PlaySafe ID status.",
			"The game operator needs to check the API URL and key permissions.",
		],
	},
	"AGE_UNAVAILABLE": {
		"head": "Age check unavailable",
		"go": "close",
		"body": [
			"PlaySafe ID did not return the age band this lobby requires.",
		],
	},
}

## Failures that are ours rather than PlaySafe ID's, and so not in the table above.
##
## Neither a lost connection nor an expired session is a refusal from PlaySafe ID.
const LOCAL := {
	"offline": {
		"head": "Cannot reach the game",
		"act": "Try again",
		"go": "retry",
		"body": [
			"The game backend did not respond.",
		],
	},
	"expired": {
		"head": "Session expired",
		"act": "Start a new session",
		"go": "restart",
		"body": [
			"The backend no longer recognises this session.",
		],
	},
}

## The copy for a failure to reach the backend. `status` is the HTTP code, or 0 when
## the game received no response.
static func local(status: int) -> Dictionary:
	var found: Dictionary = LOCAL["expired"] if status == 401 else LOCAL["offline"]

	var copy := found.duplicate()
	copy["code"] = "no response from the game backend" if status == 0 else "game backend returned HTTP %d" % status
	return copy

## Only show a diagnostic the backend identified. A null band alone says
## nothing about whether a status check ran or why it failed.
static func spec(decision: Dictionary) -> Dictionary:
	var reason := String(decision.get("reason", "UNAVAILABLE"))
	var issue := String(decision.get("issue", ""))
	var found: Dictionary = TABLE.get(reason, TABLE["UNAVAILABLE"])
	var code := "reason %s" % reason
	if reason == "UNAVAILABLE" and CHECK_ISSUES.has(issue):
		found = CHECK_ISSUES[issue]
		code += ", %s" % issue
	elif decision.get("ageBand") != null:
		code += ", age band %s" % decision.ageBand

	var copy := found.duplicate()
	copy["code"] = code

	# No action means one centred Close, rather than a Cancel on the left with empty
	# space beside it where an offer used to be.
	if not copy.has("act"):
		copy["cancel"] = "Close"

	return copy
