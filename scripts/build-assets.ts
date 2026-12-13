import { mkdir, rm } from 'node:fs/promises';
export async function prepareBuild(output: string) {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
}
