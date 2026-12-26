ui = true
disable_mlock = false

storage "file" {
  path = "/vault/file"
}

# TLS terminates at Traefik (secret.<domain>). This listener is only
# reachable inside the Docker networks, never published on the host.
listener "tcp" {
  address     = "0.0.0.0:8200"
  tls_disable = 1
}

api_addr = "http://vault:8200"
