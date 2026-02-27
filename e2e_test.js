const http = require('http');

function request(method, path, data, headers = {}) {
  const port = Number(process.env.PORT || 4000);
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    };

    const req = http.request(options, (res) => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => raw += chunk);
      res.on('end', () => {
        try {
          const parsed = raw ? JSON.parse(raw) : null;
          resolve({ statusCode: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ statusCode: res.statusCode, body: raw });
        }
      });
    });

    req.on('error', (err) => reject(err));
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

(async function(){
  try{
    const seed = String(Date.now()).slice(-6);
    const farmerPhone = `9011${seed}`;
    const workerPhone = `9022${seed}`;

    console.log('1) Signup farmer');
    console.log(await request('POST','/api/signup',{ name: 'Test Farmer', phone: farmerPhone, role: 'farmer' }));

    console.log('2) Signup worker');
    console.log(await request('POST','/api/signup',{ name: 'Test Worker', phone: workerPhone, role: 'worker' }));

    console.log('3) Request OTP farmer');
    console.log(await request('POST','/api/auth/request-otp',{ phone: farmerPhone }));

    console.log('4) Verify OTP farmer');
    const vf = await request('POST','/api/auth/verify-otp',{ phone: farmerPhone, otp: '123456' });
    console.log(vf);

    // craft tokens for auth middleware: token_<phone>_1
    const farmerToken = `token_${farmerPhone}_1`;
    const workerToken = `token_${workerPhone}_1`;

    console.log('5) Farmer posts a job');
    const postJob = await request('POST','/api/jobs',{ title: 'E2E Test Job', location: 'Guntur', wage: 500, duration: '2 days', workersNeeded: 2 }, { Authorization: farmerToken });
    console.log(postJob);

    const jobId = postJob.body && postJob.body.id;
    if(!jobId){ console.error('Failed to get job id'); process.exit(1); }

    console.log('6) Worker applies to job');
    const apply = await request('POST','/api/applications',{ jobId, workerName: 'Test Worker', phone: workerPhone }, { Authorization: workerToken });
    console.log(apply);

    const appId = apply.body && apply.body.id;
    if(!appId){ console.error('Failed to get application id'); process.exit(1); }

    console.log('7) Farmer accepts application');
    const accept = await request('PATCH',`/api/applications/${appId}/status`,{ status: 'accepted' }, { Authorization: farmerToken });
    console.log(accept);

    console.log('E2E test completed');
    process.exit(0);
  }catch(err){
    console.error('E2E error', err);
    process.exit(2);
  }
})();
