# The app can read exactly one secret path. Nothing else.
path "secret/data/whatsapp-local-agent" {
  capabilities = ["read"]
}
