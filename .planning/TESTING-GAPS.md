# Testing Gaps — Future CI Work

Documented as part of Phase 13 test quality fixes. These are remaining gaps
that require CI infrastructure to be set up first.

## CI-Dependent Gaps

1. **Remove `continue-on-error` from accuracy test CI steps**
   Once accuracy baselines are stable and thresholds are tuned, the CI steps
   should fail the build on accuracy regressions instead of continuing.

2. **Wire audio metrics pipeline (`analyzeAudio`) into CI quality gates**
   The `analyzeAudio` function in audio-renderer produces SNR, spectral,
   and transient metrics. These should be compared against baselines in CI.

3. **Add performance benchmark baseline comparison**
   Fail CI on >10% regression in transcription/rendering benchmarks.
   Requires storing baseline numbers as CI artifacts or in a config file.

4. **Track accuracy scores as CI artifacts for trend analysis**
   Export accuracy test scores (F-measure, key detection %, rhythm %) as
   structured data (JSON or CSV) for longitudinal tracking across commits.
