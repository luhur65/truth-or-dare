// PM2: jalankan `pm2 start ecosystem.config.cjs` di folder yang berisi server.mjs.
module.exports = {
  apps: [
    {
      name: 'truthordare-server',
      script: './server.mjs',
      cwd: __dirname,
      max_memory_restart: '200M',
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: '3093',
        TRUST_PROXY: '1',
        ALLOWED_ORIGINS: 'https://luhur65.github.io',
      },
    },
  ],
};
