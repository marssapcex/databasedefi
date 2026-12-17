Coldcard — the fallback PRNG, verbatim, and the guard that let it in

Quoted unmodified: micropython/micropython `extmod/modrandom.c` (the Yasmarang generator that ended up
in the seed path) and switck/libngu `ngu/random_backend.h` + `ngu/random.c` (Coinkite's wrapper — the
versions currently published, i.e. **after** the fix). The pre-fix guard is described in §3 from
Coinkite's and Block's write-ups; its exact source text is not quoted, because we did not read the
pre-fix file.

================================================================================
§1  MicroPython — Yasmarang, the generator that was never meant to make keys
================================================================================

// Yasmarang random number generator
// by Ilya Levin
// http://www.literatecode.com/yasmarang
// Public Domain

static uint32_t yasmarang_pad = 0xeda4baba, yasmarang_n = 69, yasmarang_d = 233;
static uint8_t yasmarang_dat = 0;

static uint32_t yasmarang(void) {
    yasmarang_pad += yasmarang_dat + yasmarang_d * yasmarang_n;
    yasmarang_pad = (yasmarang_pad << 3) + (yasmarang_pad >> 29);
    yasmarang_n = yasmarang_pad | 2;
    yasmarang_d ^= (yasmarang_pad << 31) + (yasmarang_pad >> 1);
    yasmarang_dat ^= (char)yasmarang_pad ^ (yasmarang_d >> 8) ^ 1;

    return yasmarang_pad ^ (yasmarang_d << 5) ^ (yasmarang_pad >> 18) ^ (yasmarang_dat << 1);
}  /* yasmarang */

and its seeding entry point:

static mp_obj_t mod_random_seed(size_t n_args, const mp_obj_t *args) {
    mp_uint_t seed;
    if (n_args == 0 || args[0] == mp_const_none) {
        #ifdef MICROPY_PY_RANDOM_SEED_INIT_FUNC
        seed = MICROPY_PY_RANDOM_SEED_INIT_FUNC;
        #else
        mp_raise_ValueError(MP_ERROR_TEXT("no default seed"));
        #endif
    } else {
        seed = mp_obj_get_int_truncated(args[0]);
    }
    yasmarang_pad = (uint32_t)seed;
    yasmarang_n = 69;
    yasmarang_d = 233;
    yasmarang_dat = 0;
    return mp_const_none;
}

Two things to notice. The whole state is **four 32-bit words seeded from one 32-bit value** — that is
where the ~40 bits in Coinkite's estimate comes from. And it is never reseeded: the `SEED_ON_IMPORT`
path runs once, at import. A generator like this is fine for `random.choice()` in a script and is not a
key generator; upstream MicroPython does not claim otherwise.

================================================================================
§2  libNgU — the wrapper that was supposed to be called (post-fix version)
================================================================================

    #elif defined(MICROPY_PY_STM)
    # if MICROPY_HW_ENABLE_RNG != 1 && NGU_STM32_EXTERNAL_RNG_GET != 1
    #  error "MICROPY_HW_ENABLE_RNG=1 or NGU_STM32_EXTERNAL_RNG_GET=1 required"
    # endif
    // MicroPython's ports/stm32/rng.c returns zero on a peripheral timeout. An
    // external provider uses the same interface, so reject zero for both paths.
    extern uint32_t rng_get(void);
    static bool chip_trng_read(uint32_t *out)
    {
        uint32_t word = rng_get();
        if(!word) {
            return false;
        }
        *out = word;
        return true;
    }

and the generator built on top of it:

    void my_random_bytes(uint8_t *dest, uint32_t count)
    {
        if(!drbg_ready) {
            drbg_setup(NULL, 0);
        }
        if(cf_hash_drbg_sha256_needs_reseed(&drbg)) {
            drbg_seed_from_chip();
        }
        cf_hash_drbg_sha256_gen(&drbg, dest, count);

        while(count) {
            uint32_t chip = checked_chip_trng();

            int here = MIN(4, count);
            for(int i = 0; i < here; i++) {
                dest[i] ^= ((uint8_t *)&chip)[i];
            }
            dest += here;
            count -= here;
        }
    }

Hash_DRBG(SHA-256) seeded from 32 words of the chip TRNG, reseeded on demand, and each output word XORed
with a fresh chip word that is rejected if it is zero or repeats. This is what the seed path should have
been calling for the last five years, and what it calls now.

================================================================================
§3  The guard that failed (described, not quoted)
================================================================================

Coinkite's board config deliberately defines the macro as zero, because libNgU supplies its own
hardware-RNG implementation:

    mpconfigboard.h:   #define MICROPY_HW_ENABLE_RNG  (0)

libNgU's guard asked whether the macro *existed*, not whether it was enabled:

    #ifndef MICROPY_HW_ENABLE_RNG          // documented behaviour; exact text not quoted here

`#define … 0` satisfies `#ifndef`. The build therefore did not compile libNgU's own `rng_get()`, and the
symbol resolved — silently — to MicroPython's Yasmarang fallback. Coinkite's post-incident wording is
that reviews "did not verify end-to-end symbol resolution and call reachability" from seed generation.

The fix is visible in §2: the guard became a value test (`!= 1`), the fallback is no longer compiled at
all, and the build fails if the wrong object defines `rng_get`. A macro that can be zero must be tested
for being one.
