const http = require('https');

const req = http.request({
    hostname: 'api.football-data.org',
    path: '/v4/competitions/WC/matches',
    method: 'GET',
    headers: {
        'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY || ''
    }
}, (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
        console.log('Status:', res.statusCode);
        console.log('Body:', data.substring(0, 500) + '...');
    });
});
req.on('error', console.error);
req.end();
