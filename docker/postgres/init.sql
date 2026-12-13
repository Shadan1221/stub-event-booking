-- Create dedicated test database alongside stub_dev on initial container bootstrap
SELECT 'CREATE DATABASE stub_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'stub_test')\gexec
