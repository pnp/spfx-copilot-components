import fs from 'node:fs';
import path from 'node:path';
import unzipper from 'unzipper';
import { assert, root } from './shared.mjs';

const MAX_PACKAGE_BYTES = 10 * 1024 * 1024;
const MAX_JS_BYTES = 1024 * 1024;
const file = path.join(root, 'sharepoint', 'solution', 'parking-ev-booking.sppkg');
const bytes = fs.readFileSync(file);
const archive = await unzipper.Open.buffer(bytes);
const javascript = archive.files.filter(item => /ClientSideAssets\/.*\.js$/i.test(item.path) && !/Strings_[a-z-]+_[a-f0-9]{32}\.js$/i.test(item.path));
const agents = archive.files.filter(item => /ClientSideAssets\/.*\.zip$/i.test(item.path));
assert.equal(javascript.length, 1, 'Expected one shared production bundle.');
assert.equal(agents.length, 1, 'Expected one current agent ZIP.');
assert(bytes.length < MAX_PACKAGE_BYTES, 'Package exceeds the reviewed 10 MiB sample limit.');
if (javascript[0].uncompressedSize >= MAX_JS_BYTES) {
  console.warn(`Warning: bundle is ${javascript[0].uncompressedSize} bytes, over the 1 MiB review threshold; justify it in the README.`);
}
assert(/_[a-f0-9]{20}\.js$/i.test(javascript[0].path), 'Unhashed production JavaScript.');
const forbidden = archive.files.filter(item => /\.(woff2?|ttf|eot)$/i.test(item.path));
assert.equal(forbidden.length, 0, 'Icon or font files must not be packaged.');
const embedded = await agents[0].buffer();
const teamsZip = path.join(root, 'teams', path.basename(agents[0].path));
assert(fs.existsSync(teamsZip), 'Current agent ZIP is missing from teams/.');
assert(embedded.equals(fs.readFileSync(teamsZip)), 'Embedded agent differs from the current Teams ZIP.');
console.log(JSON.stringify({ packageBytes: bytes.length, javascriptFiles: javascript.length, javascriptBytes: javascript[0].uncompressedSize, embeddedAgents: agents.length }));
