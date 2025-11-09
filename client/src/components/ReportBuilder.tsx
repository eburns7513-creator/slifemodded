import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, Play, Save, Download, FolderOpen, ChevronDown, ChevronRight, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import type { SavedReport, ReportField, ReportJoin } from "@shared/schema";

interface TableInfo {
  name: string;
  label: string;
  description: string;
}

interface FieldInfo {
  name: string;
  type: string;
  nullable: boolean;
  label: string;
}

interface JoinInfo {
  toTable: string;
  fromField: string;
  toField: string;
  label: string;
}

export function ReportBuilder() {
  const { toast } = useToast();
  const [primaryTable, setPrimaryTable] = useState<string>("");
  const [selectedJoins, setSelectedJoins] = useState<ReportJoin[]>([]);
  const [selectedFields, setSelectedFields] = useState<ReportField[]>([]);
  const [groupByFields, setGroupByFields] = useState<string[]>([]);
  const [orderByField, setOrderByField] = useState<string>("");
  const [orderByDirection, setOrderByDirection] = useState<"asc" | "desc">("asc");
  const [reportResults, setReportResults] = useState<any[]>([]);
  const [reportName, setReportName] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [isLoadDialogOpen, setIsLoadDialogOpen] = useState(false);
  const [isFieldPickerOpen, setIsFieldPickerOpen] = useState(false);
  const [expandedTables, setExpandedTables] = useState<Set<string>>(new Set());

  const { data: tables = [] } = useQuery<TableInfo[]>({
    queryKey: ["/api/reports/tables"],
  });

  const { data: primaryTableFields = [] } = useQuery<FieldInfo[]>({
    queryKey: ["/api/reports/tables", primaryTable, "fields"],
    enabled: !!primaryTable,
  });

  const { data: availableJoins = [] } = useQuery<JoinInfo[]>({
    queryKey: ["/api/reports/tables", primaryTable, "joins"],
    enabled: !!primaryTable,
  });

  // Fetch fields for all joined tables
  const joinedTableFields = useQuery({
    queryKey: ["/api/reports/join-fields", selectedJoins.map(j => j.table).join(",")],
    queryFn: async () => {
      const fieldsMap: Record<string, FieldInfo[]> = {};
      for (const join of selectedJoins) {
        const response = await fetch(`/api/reports/tables/${join.table}/fields`);
        const fields = await response.json();
        fieldsMap[join.table] = fields;
      }
      return fieldsMap;
    },
    enabled: selectedJoins.length > 0,
  });

  // Combine all available fields by table
  const fieldsByTable: Record<string, FieldInfo[]> = {
    [primaryTable]: primaryTableFields,
    ...(joinedTableFields.data || {})
  };

  const { data: savedReports = [] } = useQuery<SavedReport[]>({
    queryKey: ["/api/reports/saved"],
  });

  const executeReportMutation = useMutation({
    mutationFn: async (config: any) => {
      const res = await apiRequest("POST", "/api/reports/execute", config);
      return await res.json();
    },
    onSuccess: (data: any) => {
      setReportResults(data.data || []);
      toast({
        title: "Report executed",
        description: `${data.rowCount || 0} rows returned`,
      });
    },
    onError: (error: any) => {
      console.error("Execute report error:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to execute report",
        variant: "destructive",
      });
    },
  });

  const saveReportMutation = useMutation({
    mutationFn: async (config: any) => {
      const res = await apiRequest("POST", "/api/reports/save", config);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports/saved"] });
      setIsSaveDialogOpen(false);
      setReportName("");
      setReportDescription("");
      toast({
        title: "Report saved",
        description: "Your report configuration has been saved",
      });
    },
    onError: (error: any) => {
      console.error("Save report error:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to save report",
        variant: "destructive",
      });
    },
  });

  const handleAddField = (table: string, fieldName: string) => {
    const isAlreadySelected = selectedFields.some(
      f => f.table === table && f.field === fieldName
    );
    
    if (isAlreadySelected) {
      // Remove the field
      setSelectedFields(selectedFields.filter(
        f => !(f.table === table && f.field === fieldName)
      ));
    } else {
      // Add the field
      setSelectedFields([
        ...selectedFields,
        {
          table,
          field: fieldName,
          summaryFunction: "none",
        },
      ]);
    }
  };

  const isFieldSelected = (table: string, fieldName: string) => {
    return selectedFields.some(f => f.table === table && f.field === fieldName);
  };

  const toggleTableExpanded = (tableName: string) => {
    const newExpanded = new Set(expandedTables);
    if (newExpanded.has(tableName)) {
      newExpanded.delete(tableName);
    } else {
      newExpanded.add(tableName);
    }
    setExpandedTables(newExpanded);
  };

  const getSelectedFieldsCount = (tableName: string) => {
    return selectedFields.filter(f => f.table === tableName).length;
  };

  const handleAddGroupByField = (fieldIdentifier: string) => {
    if (fieldIdentifier && !groupByFields.includes(fieldIdentifier)) {
      setGroupByFields([...groupByFields, fieldIdentifier]);
    }
  };

  const handleRemoveGroupByField = (fieldIdentifier: string) => {
    setGroupByFields(groupByFields.filter(f => f !== fieldIdentifier));
  };

  const getFieldIdentifier = (field: ReportField) => {
    return `${field.table}.${field.field}`;
  };

  const getFieldLabel = (field: ReportField) => {
    const tableLabel = tables.find(t => t.name === field.table)?.label || field.table;
    const fieldInfo = fieldsByTable[field.table]?.find(f => f.name === field.field);
    return field.alias || `${tableLabel}.${fieldInfo?.label || field.field}`;
  };

  const handleRemoveField = (index: number) => {
    setSelectedFields(selectedFields.filter((_, i) => i !== index));
  };

  const handleUpdateField = (index: number, updates: Partial<ReportField>) => {
    const newFields = [...selectedFields];
    newFields[index] = { ...newFields[index], ...updates };
    setSelectedFields(newFields);
  };

  const handleAddJoin = () => {
    if (availableJoins.length > 0) {
      const join = availableJoins[0];
      setSelectedJoins([
        ...selectedJoins,
        {
          table: join.toTable,
          joinType: "inner",
          leftTable: primaryTable,
          leftField: join.fromField,
          rightField: join.toField,
        },
      ]);
    }
  };

  const handleRemoveJoin = (index: number) => {
    setSelectedJoins(selectedJoins.filter((_, i) => i !== index));
  };

  const handleUpdateJoin = (index: number, updates: Partial<ReportJoin>) => {
    const newJoins = [...selectedJoins];
    newJoins[index] = { ...newJoins[index], ...updates };
    setSelectedJoins(newJoins);
  };

  const handleExecuteReport = () => {
    if (!primaryTable || selectedFields.length === 0) {
      toast({
        title: "Error",
        description: "Please select a primary table and at least one field",
        variant: "destructive",
      });
      return;
    }

    executeReportMutation.mutate({
      primaryTable,
      joins: selectedJoins,
      fields: selectedFields,
      groupByFields,
      orderByField,
      orderByDirection,
    });
  };

  const handleSaveReport = () => {
    if (!reportName) {
      toast({
        title: "Error",
        description: "Please enter a report name",
        variant: "destructive",
      });
      return;
    }

    saveReportMutation.mutate({
      name: reportName,
      description: reportDescription,
      primaryTable,
      joins: selectedJoins,
      fields: selectedFields,
      groupByFields,
      orderByField,
      orderByDirection,
    });
  };

  const handleLoadReport = (report: SavedReport) => {
    setPrimaryTable(report.primaryTable);
    setSelectedJoins(report.joins || []);
    setSelectedFields(report.fields);
    setGroupByFields(report.groupByFields || []);
    setOrderByField(report.orderByField || "");
    setOrderByDirection((report.orderByDirection as "asc" | "desc") || "asc");
    setIsLoadDialogOpen(false);
    toast({
      title: "Report loaded",
      description: `Loaded "${report.name}"`,
    });
  };

  const handleExportCSV = () => {
    if (reportResults.length === 0) return;

    const headers = Object.keys(reportResults[0]);
    const csvContent = [
      headers.join(","),
      ...reportResults.map((row) => headers.map((h) => `"${row[h] || ""}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const allTables = [primaryTable, ...selectedJoins.map((j) => j.table)];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-report-builder-title">
            Report Builder
          </h1>
          <p className="text-muted-foreground">
            Create custom reports by selecting tables, fields, and applying summary functions
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog open={isLoadDialogOpen} onOpenChange={setIsLoadDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-load-report">
                <FolderOpen className="w-4 h-4 mr-2" />
                Load Report
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Load Saved Report</DialogTitle>
                <DialogDescription>Select a saved report to load</DialogDescription>
              </DialogHeader>
              <ScrollArea className="h-96">
                <div className="space-y-2">
                  {savedReports.map((report) => (
                    <Card
                      key={report.id}
                      className="cursor-pointer hover-elevate"
                      onClick={() => handleLoadReport(report)}
                      data-testid={`card-saved-report-${report.id}`}
                    >
                      <CardHeader className="p-4">
                        <CardTitle className="text-sm">{report.name}</CardTitle>
                        {report.description && (
                          <CardDescription className="text-xs">{report.description}</CardDescription>
                        )}
                      </CardHeader>
                    </Card>
                  ))}
                  {savedReports.length === 0 && (
                    <p className="text-center text-muted-foreground py-4">No saved reports</p>
                  )}
                </div>
              </ScrollArea>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="config">
        <TabsList>
          <TabsTrigger value="config" data-testid="tab-config">
            Configuration
          </TabsTrigger>
          <TabsTrigger value="results" data-testid="tab-results">
            Results
          </TabsTrigger>
        </TabsList>

        <TabsContent value="config" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>1. Select Primary Table</CardTitle>
              <CardDescription>Choose the main table for your report</CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={primaryTable} onValueChange={setPrimaryTable}>
                <SelectTrigger data-testid="select-primary-table">
                  <SelectValue placeholder="Select a table" />
                </SelectTrigger>
                <SelectContent>
                  {tables.map((table) => (
                    <SelectItem key={table.name} value={table.name} data-testid={`option-table-${table.name}`}>
                      {table.label} - {table.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {primaryTable && (
            <>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <div>
                    <CardTitle>2. Add Joins (Optional)</CardTitle>
                    <CardDescription>Join additional tables to access more fields</CardDescription>
                  </div>
                  <Button
                    size="sm"
                    onClick={handleAddJoin}
                    disabled={availableJoins.length === 0}
                    data-testid="button-add-join"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Join
                  </Button>
                </CardHeader>
                <CardContent>
                  {selectedJoins.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No joins added</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedJoins.map((join, index) => (
                        <div key={index} className="flex gap-2 items-end">
                          <div className="flex-1 grid grid-cols-3 gap-2">
                            <div>
                              <Label className="text-xs">Table</Label>
                              <Select
                                value={join.table}
                                onValueChange={(value) => {
                                  const selectedJoin = availableJoins.find((j) => j.toTable === value);
                                  if (selectedJoin) {
                                    handleUpdateJoin(index, {
                                      table: value,
                                      leftField: selectedJoin.fromField,
                                      rightField: selectedJoin.toField,
                                    });
                                  }
                                }}
                              >
                                <SelectTrigger data-testid={`select-join-table-${index}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {availableJoins.map((j) => (
                                    <SelectItem key={j.toTable} value={j.toTable}>
                                      {j.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label className="text-xs">Join Type</Label>
                              <Select
                                value={join.joinType}
                                onValueChange={(value: "inner" | "left" | "right") =>
                                  handleUpdateJoin(index, { joinType: value })
                                }
                              >
                                <SelectTrigger data-testid={`select-join-type-${index}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="inner">Inner Join</SelectItem>
                                  <SelectItem value="left">Left Join</SelectItem>
                                  <SelectItem value="right">Right Join</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label className="text-xs">On</Label>
                              <Input
                                value={`${join.leftTable}.${join.leftField} = ${join.table}.${join.rightField}`}
                                readOnly
                                className="text-xs"
                              />
                            </div>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleRemoveJoin(index)}
                            data-testid={`button-remove-join-${index}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <div>
                    <CardTitle>3. Select Fields</CardTitle>
                    <CardDescription>Choose which fields to include in your report</CardDescription>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => setIsFieldPickerOpen(true)}
                    data-testid="button-open-field-picker"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add/Remove Fields
                  </Button>
                </CardHeader>
                <CardContent>
                  {selectedFields.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No fields selected</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedFields.map((field, index) => (
                        <div key={index} className="flex gap-2 items-end">
                          <div className="flex-1 grid grid-cols-4 gap-2">
                            <div>
                              <Label className="text-xs">Table</Label>
                              <Input
                                value={field.table}
                                readOnly
                                className="text-xs bg-muted"
                                data-testid={`text-field-table-${index}`}
                              />
                            </div>
                            <div>
                              <Label className="text-xs">Field</Label>
                              <Input
                                value={field.field}
                                readOnly
                                className="text-xs bg-muted"
                                data-testid={`text-field-name-${index}`}
                              />
                            </div>
                            <div>
                              <Label className="text-xs">Summary Function</Label>
                              <Select
                                value={field.summaryFunction || "none"}
                                onValueChange={(value: any) =>
                                  handleUpdateField(index, { summaryFunction: value })
                                }
                              >
                                <SelectTrigger data-testid={`select-field-function-${index}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">None</SelectItem>
                                  <SelectItem value="count">COUNT</SelectItem>
                                  <SelectItem value="sum">SUM</SelectItem>
                                  <SelectItem value="avg">AVG</SelectItem>
                                  <SelectItem value="min">MIN</SelectItem>
                                  <SelectItem value="max">MAX</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label className="text-xs">Alias (Optional)</Label>
                              <Input
                                value={field.alias || ""}
                                onChange={(e) => handleUpdateField(index, { alias: e.target.value })}
                                placeholder="Custom name"
                                data-testid={`input-field-alias-${index}`}
                              />
                            </div>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleRemoveField(index)}
                            data-testid={`button-remove-field-${index}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>4. Grouping & Sorting (Optional)</CardTitle>
                  <CardDescription>Configure grouping and sorting options</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Group By Fields</Label>
                    <div className="space-y-2">
                      <Select 
                        onValueChange={handleAddGroupByField}
                        disabled={selectedFields.length === 0}
                      >
                        <SelectTrigger data-testid="select-add-group-by">
                          <SelectValue placeholder={selectedFields.length === 0 ? "No fields selected" : "Add field to group by"} />
                        </SelectTrigger>
                        <SelectContent>
                          {selectedFields.map((field, index) => {
                            const identifier = getFieldIdentifier(field);
                            const label = getFieldLabel(field);
                            return (
                              <SelectItem 
                                key={index} 
                                value={identifier}
                                disabled={groupByFields.includes(identifier)}
                              >
                                {label}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                      {groupByFields.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {groupByFields.map((fieldIdentifier, index) => {
                            const field = selectedFields.find(f => getFieldIdentifier(f) === fieldIdentifier);
                            const label = field ? getFieldLabel(field) : fieldIdentifier;
                            return (
                              <Badge 
                                key={index} 
                                variant="secondary" 
                                className="gap-1"
                                data-testid={`badge-group-by-${index}`}
                              >
                                {label}
                                <button
                                  onClick={() => handleRemoveGroupByField(fieldIdentifier)}
                                  className="ml-1 hover:text-destructive"
                                  data-testid={`button-remove-group-by-${index}`}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </Badge>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Order By Field</Label>
                      <div className="flex gap-2">
                        <Select 
                          value={orderByField} 
                          onValueChange={setOrderByField}
                          disabled={selectedFields.length === 0}
                        >
                          <SelectTrigger data-testid="select-order-by" className="flex-1">
                            <SelectValue placeholder={selectedFields.length === 0 ? "No fields selected" : "Select a field"} />
                          </SelectTrigger>
                          <SelectContent>
                            {selectedFields.map((field, index) => {
                              const identifier = getFieldIdentifier(field);
                              const label = getFieldLabel(field);
                              return (
                                <SelectItem key={index} value={identifier}>
                                  {label}
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                        {orderByField && (
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => setOrderByField("")}
                            data-testid="button-clear-order-by"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <div>
                      <Label>Direction</Label>
                      <Select value={orderByDirection} onValueChange={(v: "asc" | "desc") => setOrderByDirection(v)}>
                        <SelectTrigger data-testid="select-order-direction">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="asc">Ascending</SelectItem>
                          <SelectItem value="desc">Descending</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="flex gap-2">
                <Button onClick={handleExecuteReport} disabled={executeReportMutation.isPending} data-testid="button-execute-report">
                  <Play className="w-4 h-4 mr-2" />
                  {executeReportMutation.isPending ? "Executing..." : "Execute Report"}
                </Button>

                <Dialog open={isSaveDialogOpen} onOpenChange={setIsSaveDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" data-testid="button-save-report">
                      <Save className="w-4 h-4 mr-2" />
                      Save Report
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Save Report Configuration</DialogTitle>
                      <DialogDescription>Save this report for future use</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label>Report Name</Label>
                        <Input
                          value={reportName}
                          onChange={(e) => setReportName(e.target.value)}
                          placeholder="e.g., Monthly Sales Report"
                          data-testid="input-report-name"
                        />
                      </div>
                      <div>
                        <Label>Description (Optional)</Label>
                        <Input
                          value={reportDescription}
                          onChange={(e) => setReportDescription(e.target.value)}
                          placeholder="Brief description of the report"
                          data-testid="input-report-description"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button onClick={handleSaveReport} disabled={saveReportMutation.isPending} data-testid="button-confirm-save">
                        {saveReportMutation.isPending ? "Saving..." : "Save"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="results">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div>
                <CardTitle>Report Results</CardTitle>
                <CardDescription>
                  {reportResults.length} row{reportResults.length !== 1 ? "s" : ""}
                </CardDescription>
              </div>
              {reportResults.length > 0 && (
                <Button onClick={handleExportCSV} variant="outline" data-testid="button-export-csv">
                  <Download className="w-4 h-4 mr-2" />
                  Export CSV
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {reportResults.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  No results yet. Execute a report to see data here.
                </p>
              ) : (
                <ScrollArea className="h-96">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {Object.keys(reportResults[0]).map((header) => (
                          <TableHead key={header}>{header}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportResults.map((row, index) => (
                        <TableRow key={index}>
                          {Object.values(row).map((value: any, cellIndex) => (
                            <TableCell key={cellIndex}>{String(value || "")}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Field Picker Dialog */}
      <Dialog open={isFieldPickerOpen} onOpenChange={setIsFieldPickerOpen}>
        <DialogContent className="max-w-5xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Add/Remove Fields</DialogTitle>
            <DialogDescription>
              Click fields on the left to add them, or click selected fields on the right to remove them
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 h-[60vh]">
            {/* Left: Available Fields */}
            <div className="border rounded-lg">
              <div className="bg-muted p-3 border-b">
                <h3 className="font-semibold">Available Fields</h3>
                <p className="text-sm text-muted-foreground">Click to add</p>
              </div>
              <ScrollArea className="h-[calc(60vh-4rem)]">
                <div className="p-2 space-y-1">
                  {allTables.map((tableName) => {
                    const tableFields = fieldsByTable[tableName] || [];
                    const tableLabel = tables.find(t => t.name === tableName)?.label || tableName;
                    const selectedCount = getSelectedFieldsCount(tableName);
                    const isExpanded = expandedTables.has(tableName);
                    
                    return (
                      <div key={tableName}>
                        <button
                          onClick={() => toggleTableExpanded(tableName)}
                          className="w-full flex items-center justify-between p-2 hover-elevate active-elevate-2 rounded"
                          data-testid={`toggle-table-${tableName}`}
                        >
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                            <span className="font-medium">{tableLabel}</span>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {selectedCount}/{tableFields.length}
                          </span>
                        </button>
                        {isExpanded && (
                          <div className="ml-6 space-y-0.5 mt-1">
                            {tableFields.map((field) => {
                              const selected = isFieldSelected(tableName, field.name);
                              return (
                                <button
                                  key={field.name}
                                  onClick={() => handleAddField(tableName, field.name)}
                                  className={`w-full text-left px-3 py-2 rounded text-sm hover-elevate active-elevate-2 ${
                                    selected ? 'bg-muted' : ''
                                  }`}
                                  data-testid={`field-${tableName}-${field.name}`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span>{field.label}</span>
                                    <span className="text-xs text-muted-foreground">{field.type}</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>

            {/* Right: Selected Fields */}
            <div className="border rounded-lg">
              <div className="bg-muted p-3 border-b">
                <h3 className="font-semibold">Selected Fields ({selectedFields.length})</h3>
                <p className="text-sm text-muted-foreground">Click to remove</p>
              </div>
              <ScrollArea className="h-[calc(60vh-4rem)]">
                <div className="p-2 space-y-1">
                  {selectedFields.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">No fields selected</p>
                  ) : (
                    selectedFields.map((field, index) => {
                      const tableLabel = tables.find(t => t.name === field.table)?.label || field.table;
                      const fieldInfo = fieldsByTable[field.table]?.find(f => f.name === field.field);
                      
                      return (
                        <button
                          key={index}
                          onClick={() => handleAddField(field.table, field.field)}
                          className="w-full text-left px-3 py-2 rounded text-sm hover-elevate active-elevate-2 bg-card"
                          data-testid={`selected-field-${index}`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium">{fieldInfo?.label || field.field}</div>
                              <div className="text-xs text-muted-foreground">{tableLabel}</div>
                            </div>
                            <span className="text-xs text-muted-foreground">{fieldInfo?.type}</span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setIsFieldPickerOpen(false)} data-testid="button-close-field-picker">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
