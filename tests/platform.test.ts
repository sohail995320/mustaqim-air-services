import test from 'node:test'
import assert from 'node:assert/strict'
import {minor,datePK,money} from '../src/platform/money.ts'
import {inspectDocument} from '../supabase/functions/_shared/file-validation.ts'
test('money uses exact integer minor units',()=>{assert.equal(minor('12345.67'),1234567);assert.equal(minor('0.01'),1);assert.equal(minor('1.2'),120);for(const x of ['-1','1.001','NaN','1e4','90000000001'])assert.throws(()=>minor(x));assert.match(money(1234567),/12,345.67/)})
test('Pakistan dates handle UTC midnight boundary',()=>{assert.equal(datePK('2026-10-06T20:30:00Z'),'2026-10-07')})
test('private file signature, size and hash checks',async()=>{const result=await inspectDocument(new TextEncoder().encode('%PDF-1.7\ntest'));assert.equal(result.mime,'application/pdf');assert.equal(result.sha256.length,64);await assert.rejects(()=>inspectDocument(new TextEncoder().encode('<svg onload=x>')));await assert.rejects(()=>inspectDocument(new Uint8Array(5242881)))})
