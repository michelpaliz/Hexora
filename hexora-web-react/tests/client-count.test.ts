import { afterEach, expect, test, vi } from "vitest";
import { api } from "../src/services/api";
import { countClients } from "../src/features/clients/client-count";
afterEach(()=>vi.restoreAllMocks());
const client=(i:number,groupId="g")=>({id:`c${i}`,groupId,name:`Client ${i}`,isActive:true});
test("counts all bounded client pages with the active search and business scope",async()=>{
  const request=vi.spyOn(api,"request").mockResolvedValueOnce(Array.from({length:200},(_,i)=>client(i))).mockResolvedValueOnce([client(200),client(201)]);
  const signal=new AbortController().signal;
  expect(await countClients("g"," Gardens ","false",signal)).toBe(202);
  expect(request).toHaveBeenCalledTimes(2);
  for(const [index,args] of request.mock.calls.entries()) {
    const query=new URL(args[0],"https://example.test").searchParams;
    expect(Object.fromEntries(query)).toEqual({groupId:"g",q:"Gardens",active:"false",limit:"200",skip:String(index*200)});
    expect(args[1]?.signal).toBe(signal);
  }
});
test("refuses a total if records repeat or the business scope changes",async()=>{
  const request=vi.spyOn(api,"request").mockResolvedValueOnce(Array.from({length:200},(_,i)=>client(i))).mockResolvedValueOnce([client(0)]);
  await expect(countClients("g","","all")).rejects.toThrow("pagination");
  request.mockResolvedValueOnce([client(0,"other")]);
  await expect(countClients("g","","all")).rejects.toThrow("scope");
});
test("empty results count as zero and all statuses omit the active parameter",async()=>{
  const request=vi.spyOn(api,"request").mockResolvedValueOnce([]);
  expect(await countClients("g","","all")).toBe(0);
  expect(request.mock.calls[0][0]).not.toContain("active=");
});
