# PostgreSQL version — jaldi start karo

ZIP alag folder mein extract karo aur VS Code mein **TTP_CRM_PostgreSQL** kholo. Purane version ki files mix mat karo.

**Node.js 22.12+ aur Docker Desktop (Linux containers) chahiye.** 4 PostgreSQL processes ke liye Docker ko 4 GB RAM aur 4 CPUs allocate karna practical starting point hai. Native Windows PostgreSQL install karna zaroori nahi; Docker mein PostgreSQL + Citus milta hai.

Pehla terminal, project root se:

```powershell
cd backend
npm.cmd ci
npm.cmd run db:start
npm.cmd run dev
```

Pehli baar Docker image download hogi. `PostgreSQL Citus connected: 3 registered workers` ka message aane do. Terminal khula rakho.

Doosra terminal, project root se:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

**http://localhost:5173** kholo. Demo: **abcd@gmail.com** / **umair@basha**. Naya account khaali hoga.

AI ke liye apni key `backend/.env` mein `GEMINI_API_KEY=` par lagao aur backend restart karo. Key ZIP mein nahi hai.

Sir ko **Database** tab dikhao. Backend ke teesre terminal mein:

```powershell
npm.cmd run db:status
npm.cmd run db:verify
```

Ab backend **actual PostgreSQL + Citus** hai: 1 coordinator, 3 workers; owner ID par 12 shards. MongoDB/YugabyteDB ki zaroorat nahi. pgAdmin/DBeaver se localhost:5432, database `ttp_crm`, username `postgres`, password root `.env` mein `POSTGRES_PASSWORD` ki value use karo.

Root `.env` aur `backend/.env` dono supplied rehne do; local generated database passwords match karte hain. Kisi password ko change karo to dono jagah same value rakho.

Yeh fresh SQL database hai. Purana Mongo/Yugabyte data automatically import nahi hua. Sharding aur replication alag cheezen hain: is quick demo mein automatic worker failover nahi hai. 50M/day performance PostgreSQL par abhi measure nahi hui; purane version ka result is par apply nahi hota. Details README.md aur CAPACITY.md mein hain.
