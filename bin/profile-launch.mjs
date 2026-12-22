#!/usr/bin/env node
import { launchProfile } from './profiles.mjs';
const [kind,index,...args]=process.argv.slice(2);
launchProfile(kind,index,args).catch(error=>{console.error(`cherkani-stack: ${error.message}`);process.exitCode=1;});
