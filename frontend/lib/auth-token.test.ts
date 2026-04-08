import { clearToken, getToken, setToken } from "@/lib/auth-token";

beforeEach(() => {
  const store: Record<string, string> = {};
  const localStorageStub = {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); },
    key: () => null,
    length: 0,
  } as Storage;
  global.localStorage = localStorageStub;
  // Make window exist so the SSR guard doesn't trigger in tests.
  (global as unknown as Record<string, unknown>).window = { localStorage: localStorageStub };
});

it("returns null when no token is stored", () => {
  expect(getToken()).toBeNull();
});

it("stores and retrieves a token", () => {
  setToken("abc.def.ghi");
  expect(getToken()).toBe("abc.def.ghi");
});

it("clears the token", () => {
  setToken("abc.def.ghi");
  clearToken();
  expect(getToken()).toBeNull();
});
