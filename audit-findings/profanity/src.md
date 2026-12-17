Profanity — the 32-bit seed, verbatim

Quoted unmodified from johguse/profanity, `Dispatcher.cpp` (the tool's only release line; there is no
fixed version to compare against). The file has no fix for this and was never patched.

================================================================================
§1  Device::createSeed() — the whole bug, in nine lines
================================================================================

cl_ulong4 Dispatcher::Device::createSeed() {
#ifdef PROFANITY_DEBUG
	cl_ulong4 r;
	r.s[0] = 1;
	r.s[1] = 1;
	r.s[2] = 1;
	r.s[3] = 1;
	return r;
#else
	// Randomize private keys
	std::random_device rd;
	std::mt19937_64 eng(rd());
	std::uniform_int_distribution<cl_ulong> distr;

	cl_ulong4 r;
	r.s[0] = distr(eng);
	r.s[1] = distr(eng);
	r.s[2] = distr(eng);
	r.s[3] = distr(eng);
	return r;
#endif
}

Read the types. `std::random_device rd` is a 32-bit source on the platforms Profanity shipped for, and it
is used **once**: `std::mt19937_64 eng(rd())` seeds the Mersenne Twister from that single value. The four
64-bit draws that follow are a pure deterministic function of 32 bits of input.

So the 256-bit starting key has 32 bits of entropy, and every address the tool can print lies on one of
2^32 walks. `PROFANITY_DEBUG` shows the author was aware the seed determines everything — the debug
build pins it to `1,1,1,1` for reproducibility.

================================================================================
§2  Where the "looks random" comes from — the print path
================================================================================

static void printResult(cl_ulong4 seed, cl_ulong round, result r, cl_uchar score, ...) {
	...
	cl_ulong carry = 0;
	cl_ulong4 seedRes;

	seedRes.s[0] = seed.s[0] + round; carry = seedRes.s[0] < round;
	seedRes.s[1] = seed.s[1] + carry; carry = !seedRes.s[1];
	seedRes.s[2] = seed.s[2] + carry; carry = !seedRes.s[2];
	seedRes.s[3] = seed.s[3] + carry + r.foundId;

	std::ostringstream ss;
	ss << std::hex << std::setfill('0');
	ss << std::setw(16) << seedRes.s[3] << std::setw(16) << seedRes.s[2] << std::setw(16) << seedRes.s[1] << std::setw(16) << seedRes.s[0];
	const std::string strPrivate = ss.str();
	...
}

The private key handed to the user is `seed + round` in the **low** limbs, with `foundId` added in the
top limb. Two consequences, both exploited:

    the increment is small and structured — `+ round` on a 64-bit limb, so the step between
    consecutive candidates is a known constant, which is what makes the walk reversible with point
    subtraction rather than discrete-log work

    the printed key is 256 bits wide while the space of reachable keys is 2^32 × (rounds per seed) —
    the width of the number says nothing about the width of the set

================================================================================
§3  What a correct version would have had to do

    seed the generator from a CSPRNG with at least 128 bits of entropy (or, better, draw the full
    256-bit starting key directly from `getrandom(2)` / `BCryptGenRandom` / `SecRandomCopyBytes` and
    skip the PRNG entirely)

    never derive key material from a 32-bit source — the number of *candidate starting points* is the
    security parameter, not the bit width of the value printed afterwards

    treat the debug build as a footgun: a compile-time constant seed behind a flag is one build-system
    mistake away from shipping predictable keys

None of that was done, in any release.
