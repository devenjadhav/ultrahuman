import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { BlockList } from 'node:net';
import { Fault } from './types.js';

// Pin the validated destination for the entire request. Unsubscribe URLs come from mail.
const reserved = new BlockList();
for (const [network, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const)
  reserved.addSubnet(network, bits, 'ipv4');

export async function oneClick(url: URL, recordAttempt: () => void) {
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    (url.port && url.port !== '443')
  )
    throw new Fault(422, 'Invalid one-click destination');
  const { address } = await lookup(url.hostname, { family: 4 });
  if (reserved.check(address, 'ipv4'))
    throw new Fault(422, 'Invalid one-click destination');
  recordAttempt();
  await new Promise<void>((resolve, reject) => {
    const req = request(
      url,
      {
        method: 'POST',
        agent: false,
        family: 4,
        lookup: (_host, _options, callback) => callback(null, address, 4),
        signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      },
      (response) => {
        response.destroy();
        if (
          response.statusCode &&
          response.statusCode >= 200 &&
          response.statusCode < 300
        )
          resolve();
        else
          reject(
            new Fault(422, 'Subscription service declined one-click request'),
          );
      },
    );
    req.on('error', () =>
      reject(new Fault(409, 'One-click delivery could not be confirmed')),
    );
    req.end('List-Unsubscribe=One-Click');
  });
}
