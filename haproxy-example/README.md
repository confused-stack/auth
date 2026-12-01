This directory contains an example HaProxy configuration that's compatible with this auth service.
Additionally, it contains the example Dockerfile needed to construct a working Docker HaProxy service.

After building the HaProxy Docker image, it can be run via:

```bash
docker run --sysctl net.ipv4.ip_unprivileged_port_start=0 -p "8080:8080" --name my-running-haproxy my-haproxy
```

If any changes are made to the HaProxy config, they can easily be tested for validity via:

```bash
docker run -t --rm --name haproxy-syntax-check my-haproxy haproxy -c -f /usr/local/etc/haproxy/haproxy.cfg
```
