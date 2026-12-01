-- Provision only the dedicated test database; never reset the application database.
SELECT 'CREATE DATABASE directchannel_testing'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'directchannel_testing')
\gexec
