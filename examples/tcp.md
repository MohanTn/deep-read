# How TCP congestion control works

TCP congestion control keeps a sender from flooding the network. Each sender keeps a congestion window (cwnd) that caps how much unacknowledged data may be in flight, and grows or shrinks it based on signs of congestion such as packet loss.

## Slow start and AIMD

A connection begins in slow start, doubling cwnd every round trip until it hits the slow start threshold. After that it switches to additive increase, multiplicative decrease (AIMD): grow by one segment per RTT, halve on loss.

```mermaid
stateDiagram-v2
  [*] --> SlowStart
  SlowStart --> CongestionAvoidance: cwnd >= ssthresh
  CongestionAvoidance --> FastRecovery: 3 duplicate ACKs
  FastRecovery --> CongestionAvoidance: new ACK
  CongestionAvoidance --> SlowStart: timeout
```

## Modern variants

| Algorithm | Signal | Default on |
|---|---|---|
| Reno | Loss | Old stacks |
| CUBIC | Loss | Linux |
| BBR | Bandwidth and RTT | Google |
