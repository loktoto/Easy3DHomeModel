import base from '../../playwright.config.mjs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
export default {...base,testDir:'.',outputDir:root+'test-results',webServer:{...base.webServer,cwd:root},reporter:'list'};
