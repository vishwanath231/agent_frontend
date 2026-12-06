import { isStaleChunkError, reloadForNewVersion } from "./stale-chunk";

describe("stale chunk recovery (after a release)", () => {
  beforeEach(() => sessionStorage.clear());

  it("recognises failed lazy imports in each browser's wording, and nothing else", () => {
    expect(isStaleChunkError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/login-page--WBTLZVM.js"))).toBe(true);
    expect(isStaleChunkError(new TypeError("error loading dynamically imported module: https://x/assets/a.js"))).toBe(true);
    expect(isStaleChunkError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isStaleChunkError(new TypeError("Failed to fetch"))).toBe(false); // an API network error is not a new version
    expect(isStaleChunkError(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(isStaleChunkError(null)).toBe(false);
  });

  it("reloads once, then not again within a minute (no reload loop)", () => {
    const reload = vi.fn();
    expect(reloadForNewVersion(reload, 1_000_000)).toBe(true);
    expect(reloadForNewVersion(reload, 1_030_000)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reloadForNewVersion(reload, 1_061_000)).toBe(true); // a later release can recover again
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
