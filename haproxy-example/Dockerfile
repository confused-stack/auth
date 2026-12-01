FROM haproxy:3.4

# Download haproxy-lua-http
ADD --chown=haproxy:haproxy https://raw.githubusercontent.com/haproxytech/haproxy-lua-http/refs/heads/master/http.lua /usr/share/haproxy/haproxy-lua-http/haproxy-lua-http.lua
# Download json.lua
ADD --chown=haproxy:haproxy https://raw.githubusercontent.com/rxi/json.lua/refs/heads/master/json.lua /usr/share/haproxy/json/json.lua
# Download haproxy-auth-request
ADD --chown=haproxy:haproxy https://raw.githubusercontent.com/TimWolla/haproxy-auth-request/refs/heads/main/auth-request.lua /usr/share/haproxy/haproxy-auth-request/auth-request.lua

COPY haproxy.cfg /usr/local/etc/haproxy/haproxy.cfg

EXPOSE 8080

CMD ["haproxy", "-V", "-f", "/usr/local/etc/haproxy/haproxy.cfg"]
