import test from "node:test";
import assert from "node:assert/strict";
import {qaPreviewEnabled} from "../src/features/qa/access";
test("fixture preview is unavailable in production, unknown environments and configured Auth",()=>{
 for(const environment of ["production","test",undefined])for(const configured of [true,false])assert.equal(qaPreviewEnabled(environment,configured),false);
 assert.equal(qaPreviewEnabled("development",true),false);assert.equal(qaPreviewEnabled("development",false),true);
});
