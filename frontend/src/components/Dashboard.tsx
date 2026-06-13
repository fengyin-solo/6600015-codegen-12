import { useState } from 'react'
import { Layout, Tabs, Statistic, Row, Col, Card, Tag, Button, Input, Table, Drawer, Descriptions, Space, Progress, Modal, Form, Select, InputNumber, DatePicker, Timeline, Badge } from 'antd'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'
import { useTaskStore } from '../store/tasks'
import type { Task, TaskStatus, ExpansionRequest, ExpansionStatus } from '../types'

const { Header, Content } = Layout

const STATUS_COLORS: Record<TaskStatus, string> = {
  pending: 'default', running: 'processing', success: 'success', failed: 'error', retry: 'warning'
}

const EXPANSION_STATUS_COLORS: Record<ExpansionStatus, string> = {
  pending: 'default', approved: 'processing', rejected: 'error', cancelled: 'warning', completed: 'success', in_progress: 'blue'
}

const EXPANSION_STATUS_LABELS: Record<ExpansionStatus, string> = {
  pending: '待审批', approved: '已批准', rejected: '已拒绝', cancelled: '已取消', completed: '已完成', in_progress: '扩容中'
}

export default function Dashboard() {
  const store = useTaskStore()
  const [newTaskName, setNewTaskName] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [expansionDrawerOpen, setExpansionDrawerOpen] = useState(false)
  const [createForm] = Form.useForm()

  const taskColumns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 100 },
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '状态', dataIndex: 'status', key: 'status', render: (s: TaskStatus) => <Tag color={STATUS_COLORS[s]}>{s}</Tag> },
    { title: '节点', dataIndex: 'node', key: 'node' },
    { title: '重试', key: 'retries', render: (_: any, r: Task) => `${r.retries}/${r.maxRetries}` },
    { title: '耗时', key: 'duration', render: (_: any, r: Task) => r.duration ? `${(r.duration / 1000).toFixed(1)}s` : '-' },
    { title: '操作', key: 'actions', render: (_: any, r: Task) => (
      <Space>
        {r.status === 'failed' && <Button size="small" type="primary" onClick={() => store.retryTask(r.id)}>重试</Button>}
        {r.status === 'running' && <Button size="small" danger onClick={() => store.cancelTask(r.id)}>取消</Button>}
        <Button size="small" onClick={() => { store.selectTask(r); setDrawerOpen(true) }}>详情</Button>
      </Space>
    )},
  ]

  const successCount = store.tasks.filter(t => t.status === 'success').length
  const failedCount = store.tasks.filter(t => t.status === 'failed').length
  const runningCount = store.tasks.filter(t => t.status === 'running').length

  const pendingExpansions = store.expansions.filter(e => e.status === 'pending').length
  const approvedExpansions = store.expansions.filter(e => e.status === 'approved').length

  const expansionColumns = [
    { title: '申请编号', dataIndex: 'id', key: 'id', width: 110 },
    { title: '申请人', dataIndex: 'applicant', key: 'applicant', width: 90 },
    { title: '扩容原因', dataIndex: 'reason', key: 'reason', ellipsis: true },
    { title: '申请节点数', dataIndex: 'nodeCount', key: 'nodeCount', width: 100, render: (v: number, r: ExpansionRequest) => `${v} (当前 ${r.currentNodes})` },
    { title: '期望到位', key: 'expectedTime', width: 130, render: (_: any, r: ExpansionRequest) => new Date(r.expectedTime).toLocaleString() },
    { title: '状态', dataIndex: 'status', key: 'status', width: 100, render: (s: ExpansionStatus) => <Tag color={EXPANSION_STATUS_COLORS[s]}>{EXPANSION_STATUS_LABELS[s]}</Tag> },
    { title: '进度', dataIndex: 'progress', key: 'progress', width: 160, render: (v: number, r: ExpansionRequest) => (
      <Progress
        percent={v}
        size="small"
        status={r.status === 'rejected' || r.status === 'cancelled' ? 'exception' : r.status === 'completed' ? 'success' : (r.status === 'approved' || r.status === 'in_progress') ? 'active' : 'normal'}
      />
    )},
    { title: '操作', key: 'actions', width: 200, render: (_: any, r: ExpansionRequest) => (
      <Space size="small">
        {r.status === 'pending' && (
          <>
            <Button size="small" type="primary" onClick={() => store.approveExpansion(r.id, '已批准，请联系运维团队执行')}>批准</Button>
            <Button size="small" danger onClick={() => store.rejectExpansion(r.id, '资源不足，暂无法扩容')}>拒绝</Button>
          </>
        )}
        {(r.status === 'pending' || r.status === 'approved') && (
          <Button size="small" onClick={() => store.cancelExpansion(r.id)}>取消</Button>
        )}
        <Button size="small" onClick={() => { store.selectExpansion(r); setExpansionDrawerOpen(true) }}>详情</Button>
      </Space>
    )},
  ]

  const handleCreateExpansion = () => {
    createForm.validateFields().then(values => {
      store.addExpansion({
        applicant: values.applicant,
        reason: values.reason,
        nodeCount: values.nodeCount,
        expectedTime: values.expectedTime ? values.expectedTime.valueOf() : Date.now() + 7200000,
      })
      createForm.resetFields()
      setCreateModalOpen(false)
    })
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <h1 style={{ color: 'white', margin: 0, fontSize: 18 }}>🔧 分布式任务调度与监控平台</h1>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <Input placeholder="任务名称" value={newTaskName} onChange={e => setNewTaskName(e.target.value)} style={{ width: 160 }} />
          <Button type="primary" onClick={() => { if (newTaskName) { store.addTask(newTaskName); setNewTaskName('') } }}>
            添加任务
          </Button>
        </div>
      </Header>
      <Content style={{ padding: 16 }}>
        {/* Stats */}
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={4}><Card><Statistic title="总任务" value={store.tasks.length} /></Card></Col>
          <Col span={4}><Card><Statistic title="运行中" value={runningCount} valueStyle={{ color: '#1890ff' }} /></Card></Col>
          <Col span={4}><Card><Statistic title="成功" value={successCount} valueStyle={{ color: '#52c41a' }} /></Card></Col>
          <Col span={4}><Card><Statistic title="失败" value={failedCount} valueStyle={{ color: '#ff4d4f' }} /></Card></Col>
          <Col span={4}><Card><Statistic title="待审批扩容" value={pendingExpansions} valueStyle={{ color: pendingExpansions > 0 ? '#faad14' : undefined }} prefix={pendingExpansions > 0 ? <Badge status="warning" /> : undefined} /></Card></Col>
          <Col span={4}><Card><Statistic title="扩容中" value={approvedExpansions} valueStyle={{ color: approvedExpansions > 0 ? '#1890ff' : undefined }} /></Card></Col>
        </Row>

        <Tabs items={[
          { key: 'metrics', label: '监控指标', children: (
            <Row gutter={16}>
              <Col span={12}>
                <Card title="运行中任务数">
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={store.metrics}>
                      <XAxis dataKey="time" tickFormatter={t => new Date(t).toLocaleTimeString()} fontSize={10} />
                      <YAxis fontSize={10} />
                      <Tooltip labelFormatter={t => new Date(t as number).toLocaleString()} />
                      <Area type="monotone" dataKey="runningTasks" stroke="#1890ff" fill="#1890ff" fillOpacity={0.3} />
                    </AreaChart>
                  </ResponsiveContainer>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="成功率 %">
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={store.metrics}>
                      <XAxis dataKey="time" tickFormatter={t => new Date(t).toLocaleTimeString()} fontSize={10} />
                      <YAxis domain={[0, 100]} fontSize={10} />
                      <Tooltip labelFormatter={t => new Date(t as number).toLocaleString()} />
                      <Line type="monotone" dataKey="successRate" stroke="#52c41a" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </Card>
              </Col>
              <Col span={24} style={{ marginTop: 16 }}>
                <Card title="平均延迟 (ms)">
                  <ResponsiveContainer width="100%" height={150}>
                    <AreaChart data={store.metrics}>
                      <XAxis dataKey="time" tickFormatter={t => new Date(t).toLocaleTimeString()} fontSize={10} />
                      <YAxis fontSize={10} />
                      <Tooltip />
                      <Area type="monotone" dataKey="avgLatency" stroke="#faad14" fill="#faad14" fillOpacity={0.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </Card>
              </Col>
            </Row>
          )},
          { key: 'tasks', label: '任务列表', children: (
            <Table dataSource={store.tasks} columns={taskColumns} rowKey="id" size="small" pagination={{ pageSize: 10 }} />
          )},
          { key: 'nodes', label: '集群节点', children: (
            <Row gutter={16}>
              {store.nodes.map(node => (
                <Col span={8} key={node.id} style={{ marginBottom: 16 }}>
                  <Card title={<span>{node.type === 'scheduler' ? '🎯' : '⚙️'} {node.name}</span>}
                    extra={<Tag color={node.status === 'online' ? 'green' : node.status === 'overloaded' ? 'orange' : 'red'}>{node.status}</Tag>}>
                    <Progress percent={Math.round(node.cpu)} strokeColor={node.cpu > 80 ? '#ff4d4f' : '#1890ff'} format={v => `CPU ${v}%`} />
                    <Progress percent={Math.round(node.memory)} strokeColor={node.memory > 80 ? '#ff4d4f' : '#52c41a'} format={v => `MEM ${v}%`} />
                    <div style={{ marginTop: 8, fontSize: 12, color: '#888' }}>
                      任务数: {node.tasks} | 运行时间: {Math.floor(node.uptime / 3600)}h
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          )},
          { key: 'expansion', label: <span>节点扩容 {pendingExpansions > 0 && <Badge count={pendingExpansions} style={{ marginLeft: 4 }} />}</span>, children: (
            <div>
              <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Space>
                  <Tag color="default">待审批: {pendingExpansions}</Tag>
                  <Tag color="processing">扩容中: {approvedExpansions}</Tag>
                  <Tag color="success">已完成: {store.expansions.filter(e => e.status === 'completed').length}</Tag>
                </Space>
                <Button type="primary" onClick={() => setCreateModalOpen(true)}>提交扩容申请</Button>
              </div>
              <Table
                dataSource={store.expansions}
                columns={expansionColumns}
                rowKey="id"
                size="small"
                pagination={{ pageSize: 10 }}
                expandable={{
                  expandedRowRender: (record: ExpansionRequest) => (
                    <div style={{ padding: '8px 0' }}>
                      <Row gutter={24}>
                        <Col span={12}>
                          <Descriptions column={1} size="small">
                            <Descriptions.Item label="扩容原因">{record.reason}</Descriptions.Item>
                            <Descriptions.Item label="备注">{record.notes || '无'}</Descriptions.Item>
                          </Descriptions>
                        </Col>
                        <Col span={12}>
                          <Timeline
                            items={[
                              { color: 'green', children: `提交申请 - ${new Date(record.createdAt).toLocaleString()}` },
                              record.approvedAt ? { color: 'blue', children: `审批通过 - ${new Date(record.approvedAt).toLocaleString()}` } : { color: 'gray', children: '等待审批' },
                              record.completedAt ? { color: 'green', children: `扩容完成 - ${new Date(record.completedAt).toLocaleString()}` } : record.status === 'approved' ? { color: 'blue', children: `扩容进行中 (${record.progress}%)` } : undefined,
                            ].filter((x): x is { color: string; children: string } => !!x)}
                          />
                        </Col>
                      </Row>
                    </div>
                  ),
                }}
              />
            </div>
          )},
        ]} />

        {/* Task Detail Drawer */}
        <Drawer title="任务详情" open={drawerOpen} onClose={() => setDrawerOpen(false)} width={480}>
          {store.selectedTask && (
            <>
              <Descriptions column={1} bordered size="small">
                <Descriptions.Item label="ID">{store.selectedTask.id}</Descriptions.Item>
                <Descriptions.Item label="名称">{store.selectedTask.name}</Descriptions.Item>
                <Descriptions.Item label="状态"><Tag color={STATUS_COLORS[store.selectedTask.status]}>{store.selectedTask.status}</Tag></Descriptions.Item>
                <Descriptions.Item label="执行节点">{store.selectedTask.node}</Descriptions.Item>
                <Descriptions.Item label="重试次数">{store.selectedTask.retries}/{store.selectedTask.maxRetries}</Descriptions.Item>
                <Descriptions.Item label="创建时间">{new Date(store.selectedTask.createdAt).toLocaleString()}</Descriptions.Item>
                <Descriptions.Item label="耗时">{store.selectedTask.duration ? `${(store.selectedTask.duration / 1000).toFixed(1)}s` : '-'}</Descriptions.Item>
              </Descriptions>
              <h4 style={{ marginTop: 16 }}>执行日志</h4>
              <pre style={{ background: '#1f1f1f', padding: 12, borderRadius: 8, fontSize: 12, maxHeight: 300, overflow: 'auto' }}>
                {store.selectedTask.logs.join('\n')}
              </pre>
            </>
          )}
        </Drawer>

        {/* Expansion Detail Drawer */}
        <Drawer title="扩容申请详情" open={expansionDrawerOpen} onClose={() => { setExpansionDrawerOpen(false); store.selectExpansion(null) }} width={520}>
          {store.selectedExpansion && (
            <>
              <Descriptions column={1} bordered size="small">
                <Descriptions.Item label="申请编号">{store.selectedExpansion.id}</Descriptions.Item>
                <Descriptions.Item label="申请人">{store.selectedExpansion.applicant}</Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag color={EXPANSION_STATUS_COLORS[store.selectedExpansion.status]}>
                    {EXPANSION_STATUS_LABELS[store.selectedExpansion.status]}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="扩容原因">{store.selectedExpansion.reason}</Descriptions.Item>
                <Descriptions.Item label="申请节点数">{store.selectedExpansion.nodeCount} 个</Descriptions.Item>
                <Descriptions.Item label="当前节点数">{store.selectedExpansion.currentNodes} 个</Descriptions.Item>
                <Descriptions.Item label="扩容后节点数">{store.selectedExpansion.currentNodes + store.selectedExpansion.nodeCount} 个</Descriptions.Item>
                <Descriptions.Item label="期望到位时间">{new Date(store.selectedExpansion.expectedTime).toLocaleString()}</Descriptions.Item>
                <Descriptions.Item label="提交时间">{new Date(store.selectedExpansion.createdAt).toLocaleString()}</Descriptions.Item>
                {store.selectedExpansion.approvedAt && (
                  <Descriptions.Item label="审批时间">{new Date(store.selectedExpansion.approvedAt).toLocaleString()}</Descriptions.Item>
                )}
                {store.selectedExpansion.completedAt && (
                  <Descriptions.Item label="完成时间">{new Date(store.selectedExpansion.completedAt).toLocaleString()}</Descriptions.Item>
                )}
                <Descriptions.Item label="备注">{store.selectedExpansion.notes || '无'}</Descriptions.Item>
              </Descriptions>
              <h4 style={{ marginTop: 16, marginBottom: 12 }}>扩容进度</h4>
              <Progress
                percent={store.selectedExpansion.progress}
                status={store.selectedExpansion.status === 'rejected' || store.selectedExpansion.status === 'cancelled' ? 'exception' : store.selectedExpansion.status === 'completed' ? 'success' : (store.selectedExpansion.status === 'approved' || store.selectedExpansion.status === 'in_progress') ? 'active' : 'normal'}
                strokeColor={{ from: '#1890ff', to: '#52c41a' }}
              />
              <h4 style={{ marginTop: 16, marginBottom: 12 }}>处理时间线</h4>
              <Timeline
                items={[
                  { color: 'green', children: `提交扩容申请 - ${new Date(store.selectedExpansion.createdAt).toLocaleString()}` },
                  store.selectedExpansion.approvedAt
                    ? { color: 'blue', children: `审批通过 - ${new Date(store.selectedExpansion.approvedAt).toLocaleString()}` }
                    : { color: 'gray', children: '等待审批...' },
                  (store.selectedExpansion.status === 'approved' || store.selectedExpansion.status === 'in_progress') && store.selectedExpansion.progress < 100
                    ? { color: 'blue', children: `扩容进行中 - 当前进度 ${store.selectedExpansion.progress}%` }
                    : undefined,
                  store.selectedExpansion.completedAt
                    ? { color: 'green', children: `扩容完成 - ${new Date(store.selectedExpansion.completedAt).toLocaleString()}` }
                    : undefined,
                  store.selectedExpansion.status === 'rejected'
                    ? { color: 'red', children: `申请被拒绝 - ${store.selectedExpansion.notes}` }
                    : undefined,
                  store.selectedExpansion.status === 'cancelled'
                    ? { color: 'orange', children: '申请已取消' }
                    : undefined,
                ].filter((x): x is { color: string; children: string } => !!x)}
              />
              {store.selectedExpansion.status === 'pending' && (
                <Space style={{ marginTop: 16 }}>
                  <Button type="primary" onClick={() => { store.approveExpansion(store.selectedExpansion!.id, '已批准，请联系运维团队执行'); setExpansionDrawerOpen(false) }}>批准申请</Button>
                  <Button danger onClick={() => { store.rejectExpansion(store.selectedExpansion!.id, '资源不足，暂无法扩容'); setExpansionDrawerOpen(false) }}>拒绝申请</Button>
                </Space>
              )}
            </>
          )}
        </Drawer>

        {/* Create Expansion Modal */}
        <Modal
          title="提交扩容申请"
          open={createModalOpen}
          onOk={handleCreateExpansion}
          onCancel={() => { createForm.resetFields(); setCreateModalOpen(false) }}
          okText="提交"
          cancelText="取消"
          width={520}
        >
          <Form form={createForm} layout="vertical" style={{ marginTop: 16 }}>
            <Form.Item name="applicant" label="申请人" rules={[{ required: true, message: '请输入申请人' }]}>
              <Select placeholder="选择申请人" options={[
                { value: 'admin', label: 'admin' },
                { value: 'ops', label: 'ops' },
                { value: 'dev-team', label: 'dev-team' },
              ]} />
            </Form.Item>
            <Form.Item name="reason" label="扩容原因" rules={[{ required: true, message: '请输入扩容原因' }]}>
              <Input.TextArea rows={3} placeholder="请描述扩容原因，例如：任务高峰期即将来临，需要增加节点以应对负载" />
            </Form.Item>
            <Form.Item name="nodeCount" label="申请节点数" rules={[{ required: true, message: '请输入申请节点数' }]}>
              <InputNumber min={1} max={20} style={{ width: '100%' }} placeholder="请输入需要新增的节点数量" />
            </Form.Item>
            <Form.Item name="expectedTime" label="期望到位时间">
              <DatePicker showTime style={{ width: '100%' }} placeholder="选择期望扩容节点到位的时间" />
            </Form.Item>
          </Form>
        </Modal>
      </Content>
    </Layout>
  )
}
